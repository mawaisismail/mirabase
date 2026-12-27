package mirabase

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// MaxPutBytes is the largest body a single write sends; a larger file goes through the multipart upload flow on
// its own.
const MaxPutBytes = 16 * 1024 * 1024

const (
	partsPerRequest = 32
	partConcurrency = 4
)

// FilesService reads and writes files by path in a Space. Reach it as Client.Files.
type FilesService struct{ c *Client }

// FileWriteParams adjust a write. The zero value writes to main in the client's Space, last write wins.
type FileWriteParams struct {
	// Space defaults to the pinned Space, then the default Space.
	Space string
	// ContentType defaults to text/plain for WriteString and application/octet-stream otherwise.
	ContentType string
	// IfMatch writes only if the file is still at this ETag; otherwise the call fails with 412.
	IfMatch string
	// CreateOnly fails with 412 if the file already exists.
	CreateOnly bool
	// WaitSeconds holds the response up to this many seconds (at most 10) for indexing to finish. The write
	// commits either way. Not available for files over MaxPutBytes.
	WaitSeconds int
	// SessionID is your id for the conversation this change came from. Main only.
	SessionID string
	// Message is why the file changed, one line of 1 to 120 characters, stored as the version's message. Main
	// only. Not with a file over MaxPutBytes: the multipart upload cannot carry it.
	Message string
	// BaseVersionID is the version this write was based on, when you do not send IfMatch. It is recorded, not
	// enforced: the write still succeeds and FileWrite.StaleBase is true when the file has moved on. Main only.
	// Not with a file over MaxPutBytes: the multipart upload cannot carry it.
	BaseVersionID string
	// OccurredAt is when the content happened; retrieval's time filter goes by it. Main only.
	OccurredAt *time.Time
	// Metadata replaces the Entry's metadata as a whole; nil keeps what is there. Main only.
	Metadata Metadata
	// MemoryExclude true keeps the file out of memory distillation, false distills it again. Main only.
	MemoryExclude *bool
}

// WriteString creates or replaces a text file.
func (s *FilesService) WriteString(ctx context.Context, path, content string, params *FileWriteParams, opts ...RequestOption) (*FileWrite, error) {
	p := FileWriteParams{}
	if params != nil {
		p = *params
	}
	if p.ContentType == "" {
		p.ContentType = "text/plain"
	}
	return s.Write(ctx, path, []byte(content), &p, opts...)
}

// Write creates or replaces a file. Bodies over MaxPutBytes go through the multipart upload flow on their own.
func (s *FilesService) Write(ctx context.Context, path string, content []byte, params *FileWriteParams, opts ...RequestOption) (*FileWrite, error) {
	if len(content) > MaxPutBytes {
		return s.Upload(ctx, path, bytes.NewReader(content), int64(len(content)), params, opts...)
	}
	p := FileWriteParams{}
	if params != nil {
		p = *params
	}
	spaceID, err := s.c.spaceID(ctx, p.Space)
	if err != nil {
		return nil, err
	}
	query := urlValues(map[string]string{"path": path, "session_id": p.SessionID, "message": p.Message, "base_version_id": p.BaseVersionID, "occurred_at": formatTime(p.OccurredAt), "memory_exclude": boolParam(p.MemoryExclude)})
	if p.Metadata != nil {
		// The body is the file's bytes, so metadata rides in the query as JSON.
		data, _ := json.Marshal(p.Metadata)
		query.Set("metadata", string(data))
	}
	r := &request{op: opFilesWrite, pathParams: map[string]string{"space_id": spaceID}, query: query, header: http.Header{}, body: content, contentType: contentTypeOr(p.ContentType)}
	if r.body == nil {
		r.body = []byte{}
	}
	if p.IfMatch != "" {
		r.header.Set("If-Match", p.IfMatch)
	}
	if p.CreateOnly {
		r.header.Set("If-None-Match", "*")
	}
	if p.WaitSeconds > 0 {
		r.header.Set("Prefer", "wait="+strconv.Itoa(p.WaitSeconds))
	}
	out := &FileWrite{}
	meta, err := s.c.t.call(ctx, r, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

func contentTypeOr(ct string) string {
	if ct == "" {
		return "application/octet-stream"
	}
	return ct
}

// FileReadParams pick what to read.
type FileReadParams struct {
	Space string
	// Version is a version id; defaults to the latest.
	Version string
	// Snapshot is a snapshot id or name: read the version that snapshot pinned.
	Snapshot string
}

func (p *FileReadParams) query(path string) map[string]string {
	q := map[string]string{"path": path}
	if p != nil {
		q["version"], q["snapshot"] = p.Version, p.Snapshot
	}
	return q
}

func (p *FileReadParams) space() string {
	if p == nil {
		return ""
	}
	return p.Space
}

// Read returns the bytes of a file, by default the latest version. params may be nil.
func (s *FilesService) Read(ctx context.Context, path string, params *FileReadParams, opts ...RequestOption) (*FileContent, error) {
	res, err := s.get(ctx, opFilesRead, params.space(), params.query(path), nil, false, opts)
	if err != nil {
		return nil, err
	}
	return &FileContent{Bytes: res.body, Stat: statOf(res)}, nil
}

// ReadIfChanged returns the bytes of a file unless it is still at etag (from your last read, write or listing);
// nil, nil means nothing changed and nothing was downloaded.
func (s *FilesService) ReadIfChanged(ctx context.Context, path, etag string, params *FileReadParams, opts ...RequestOption) (*FileContent, error) {
	res, err := s.get(ctx, opFilesRead, params.space(), params.query(path), http.Header{"If-None-Match": {etag}}, true, opts)
	if err != nil {
		return nil, err
	}
	if res.status == http.StatusNotModified {
		return nil, nil
	}
	return &FileContent{Bytes: res.body, Stat: statOf(res)}, nil
}

// ReadText returns the extracted text of a file. Unlike Read, it works for PDFs and other parsed formats once
// they are processed.
func (s *FilesService) ReadText(ctx context.Context, path string, params *FileReadParams, opts ...RequestOption) (string, error) {
	q := params.query(path)
	q["view"] = "text"
	res, err := s.get(ctx, opFilesRead, params.space(), q, nil, false, opts)
	if err != nil {
		return "", err
	}
	var content struct {
		Text string `json:"text"`
	}
	if err := json.Unmarshal(res.body, &content); err != nil {
		return "", &Error{Status: res.status, Code: "invalid_response", Message: "The text view could not be decoded: " + err.Error(), Operation: opFilesRead.id}
	}
	return content.Text, nil
}

// TextWindowParams pick one window of a file's extracted text. FileReadParams picks the file's version as for
// ReadText.
type TextWindowParams struct {
	FileReadParams
	// Offset is where the window starts, in characters (Unicode code points): 0, a previous TextWindow.NextOffset,
	// or a heading's Offset. It is always sent, so the reply always says where the window sits.
	Offset int
	// MaxChars is the most characters the window holds, 1 to 100,000; 0 leaves it to the service (16,000). A window
	// that does not reach the end stops at a line break where it can, so it may hold fewer.
	MaxChars int
}

// TextWindow is one window of a file's extracted text and where it sits in the whole text. Offsets and counts are
// in characters (Unicode code points), not bytes.
type TextWindow struct {
	Text string
	// VersionID is the version the window was cut from. Pass it as Version when reading on, so a file changed
	// halfway through cannot mix two versions.
	VersionID string
	// Offset is where Text starts in the whole text; an Offset past the end is brought back to the end.
	Offset        int
	ReturnedChars int
	TotalChars    int
	// Truncated is true when more text follows this window, and NextOffset is then where the next one starts.
	Truncated  bool
	NextOffset int
	// Outline lists the headings of the whole text (at most 60) when the window is not the whole text.
	Outline []TextHeading

	Meta ResponseMeta
}

// TextHeading is one heading of the text a window was cut from.
type TextHeading struct {
	// Level is the ATX heading level, 1 to 6.
	Level int    `json:"level"`
	Title string `json:"title"`
	// Offset is where the heading line starts, usable as TextWindowParams.Offset.
	Offset int `json:"offset"`
}

// ReadTextWindow returns one window of a file's extracted text, for a text too long to read in one piece. A
// negative Offset or MaxChars is refused before anything is sent. To read the whole text, follow NextOffset while
// Truncated is true, on the version of the first window:
//
//	p := &mirabase.TextWindowParams{MaxChars: 16000}
//	for {
//		w, err := mb.Files.ReadTextWindow(ctx, "/report.pdf", p)
//		if err != nil {
//			return err
//		}
//		use(w.Text)
//		if !w.Truncated {
//			break
//		}
//		p.Version, p.Offset = w.VersionID, w.NextOffset
//	}
func (s *FilesService) ReadTextWindow(ctx context.Context, path string, params *TextWindowParams, opts ...RequestOption) (*TextWindow, error) {
	p := TextWindowParams{}
	if params != nil {
		p = *params
	}
	if p.Offset < 0 || p.MaxChars < 0 {
		return nil, configError("invalid_text_window", "Offset and MaxChars must not be negative.", "fix_request")
	}
	q := p.FileReadParams.query(path)
	q["view"] = "text"
	// strconv, not itoa: itoa turns 0 into "", which would leave offset out, and the reply then has no window.
	q["offset"] = strconv.Itoa(p.Offset)
	if p.MaxChars > 0 {
		q["max_chars"] = strconv.Itoa(p.MaxChars)
	}
	res, err := s.get(ctx, opFilesRead, p.Space, q, nil, false, opts)
	if err != nil {
		return nil, err
	}
	var content struct {
		VersionID string `json:"version_id"`
		Text      string `json:"text"`
		Window    *struct {
			Offset        int           `json:"offset"`
			ReturnedChars int           `json:"returned_chars"`
			TotalChars    int           `json:"total_chars"`
			Truncated     bool          `json:"truncated"`
			NextOffset    int           `json:"next_offset"`
			Outline       []TextHeading `json:"outline"`
		} `json:"content_window"`
	}
	if err := json.Unmarshal(res.body, &content); err != nil {
		return nil, &Error{Status: res.status, Code: "invalid_response", Message: "The text window could not be decoded: " + err.Error(), Operation: opFilesRead.id}
	}
	if content.Window == nil {
		// Without it Truncated would read false, and a loop would stop as if the text had ended.
		return nil, &Error{Status: res.status, Code: "invalid_response", Message: "The text view has no content_window.", Operation: opFilesRead.id}
	}
	w := content.Window
	return &TextWindow{
		Text: content.Text, VersionID: content.VersionID, Offset: w.Offset, ReturnedChars: w.ReturnedChars,
		TotalChars: w.TotalChars, Truncated: w.Truncated, NextOffset: w.NextOffset, Outline: w.Outline, Meta: res.meta,
	}, nil
}

// Stat returns a file's version, Entry and indexing state without its body.
func (s *FilesService) Stat(ctx context.Context, path string, params *FileReadParams, opts ...RequestOption) (*FileStat, error) {
	q := params.query(path)
	delete(q, "version")
	res, err := s.get(ctx, opFilesHead, params.space(), q, nil, false, opts)
	if err != nil {
		return nil, err
	}
	stat := statOf(res)
	return &stat, nil
}

// FileVersionsParams adjust a listing of a file's versions.
type FileVersionsParams struct {
	ListParams
	Space string
}

// Versions lists the versions of the file at path, newest first: Entries.ListVersions by path instead of Entry id.
// Main only; a branch has no versions. params may be nil.
func (s *FilesService) Versions(path string, params *FileVersionsParams, opts ...RequestOption) *Pager[EntryVersion] {
	p := FileVersionsParams{}
	if params != nil {
		p = *params
	}
	query := map[string]string{"path": path, "limit": itoa(p.Limit)}
	return newPager(func(ctx context.Context, cursor string) (*Page[EntryVersion], error) {
		spaceID, err := s.c.spaceID(ctx, p.Space)
		if err != nil {
			return nil, err
		}
		return getPage[EntryVersion](ctx, s.c.t, opFilesVersions, map[string]string{"space_id": spaceID}, query, cursor, opts)
	})
}

// FileDiffParams adjust a version diff by path.
type FileDiffParams struct {
	Space string
	// To is the version id to compare to; empty compares to the latest version.
	To string
}

// Diff compares two versions of the file at path, from to params.To (or the latest version when params is nil or
// To is empty): Entries.Diff by path instead of Entry id. Main only; a branch has no versions. params may be nil.
func (s *FilesService) Diff(ctx context.Context, path, from string, params *FileDiffParams, opts ...RequestOption) (*VersionDiff, error) {
	p := FileDiffParams{}
	if params != nil {
		p = *params
	}
	spaceID, err := s.c.spaceID(ctx, p.Space)
	if err != nil {
		return nil, err
	}
	out := &VersionDiff{}
	r := &request{
		op:         opFilesDiff,
		pathParams: map[string]string{"space_id": spaceID},
		query:      urlValues(map[string]string{"path": path, "from": from, "to": p.To}),
	}
	meta, err := s.c.t.call(ctx, r, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// FileDeleteParams adjust a delete.
type FileDeleteParams struct {
	Space string
	// IfMatch deletes only if the file is still at this ETag.
	IfMatch string
}

// Delete moves a file to the trash. A second delete is 404. params may be nil.
func (s *FilesService) Delete(ctx context.Context, path string, params *FileDeleteParams, opts ...RequestOption) (*FileDeletion, error) {
	p := FileDeleteParams{}
	if params != nil {
		p = *params
	}
	spaceID, err := s.c.spaceID(ctx, p.Space)
	if err != nil {
		return nil, err
	}
	r := &request{op: opFilesDelete, pathParams: map[string]string{"space_id": spaceID}, query: urlValues(map[string]string{"path": path}), header: http.Header{}}
	if p.IfMatch != "" {
		r.header.Set("If-Match", p.IfMatch)
	}
	out := &FileDeletion{}
	meta, err := s.c.t.call(ctx, r, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

func (s *FilesService) get(ctx context.Context, op *operation, space string, query map[string]string, header http.Header, notModifiedOK bool, opts []RequestOption) (*response, error) {
	spaceID, err := s.c.spaceID(ctx, space)
	if err != nil {
		return nil, err
	}
	r := &request{op: op, pathParams: map[string]string{"space_id": spaceID}, query: urlValues(query), header: header, notModifiedOK: notModifiedOK}
	return s.c.t.do(ctx, r, opts, false)
}

func statOf(res *response) FileStat {
	h := res.header
	size := int64(-1)
	if v := h.Get("Content-Length"); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			size = n
		}
	}
	state := h.Get("Mirabase-Knowledge-State")
	if state == "" {
		state = "readable"
	}
	return FileStat{
		ETag: h.Get("ETag"), EntryID: h.Get("Mirabase-Entry-Id"), VersionID: h.Get("Mirabase-Version-Id"),
		KnowledgeState: state, ContentType: h.Get("Content-Type"), Size: size, Meta: res.meta,
	}
}

type upload struct {
	ID       string `json:"id"`
	PartSize int64  `json:"part_size"`
}

type uploadPartTarget struct {
	PartNumber int    `json:"part_number"`
	URL        string `json:"url"`
}

type uploadParts struct {
	Data            []uploadPartTarget `json:"data"`
	Received        []completedPart    `json:"received"`
	RequiredHeaders map[string]string  `json:"required_headers"`
}

type completedPart struct {
	PartNumber int    `json:"part_number"`
	ETag       string `json:"etag"`
}

func invalidUploadPartsError(message string) *Error {
	return &Error{
		Code:      "invalid_response",
		Message:   message,
		Retryable: Bool(false),
		Operation: opUploadsParts.id,
	}
}

func planUploadParts(requested []int, total int, known map[int]string, plan *uploadParts, requireAll bool) (map[int]string, []uploadPartTarget, error) {
	allowed := make(map[int]bool, len(requested))
	for _, n := range requested {
		allowed[n] = true
	}
	received := make(map[int]string, len(plan.Received))
	for _, part := range plan.Received {
		if part.PartNumber < 1 || part.PartNumber > total {
			return nil, nil, invalidUploadPartsError("The service returned an out-of-range upload part number: " + strconv.Itoa(part.PartNumber) + ".")
		}
		if !allowed[part.PartNumber] {
			return nil, nil, invalidUploadPartsError("The service returned an unrequested upload part number: " + strconv.Itoa(part.PartNumber) + ".")
		}
		if strings.TrimSpace(part.ETag) == "" {
			return nil, nil, invalidUploadPartsError("The service returned no valid ETag for upload part " + strconv.Itoa(part.PartNumber) + ".")
		}
		if prior, ok := received[part.PartNumber]; ok && prior != part.ETag {
			return nil, nil, invalidUploadPartsError("The service returned conflicting ETags for upload part " + strconv.Itoa(part.PartNumber) + ".")
		}
		if prior, ok := known[part.PartNumber]; ok && prior != part.ETag {
			return nil, nil, invalidUploadPartsError("The service returned conflicting ETags for upload part " + strconv.Itoa(part.PartNumber) + ".")
		}
		received[part.PartNumber] = part.ETag
	}
	urls := make(map[int]string, len(plan.Data))
	out := make([]uploadPartTarget, 0, len(plan.Data))
	for _, target := range plan.Data {
		if target.PartNumber < 1 || target.PartNumber > total {
			return nil, nil, invalidUploadPartsError("The service returned an out-of-range upload part number: " + strconv.Itoa(target.PartNumber) + ".")
		}
		if !allowed[target.PartNumber] {
			return nil, nil, invalidUploadPartsError("The service returned an unrequested upload part number: " + strconv.Itoa(target.PartNumber) + ".")
		}
		if strings.TrimSpace(target.URL) == "" {
			return nil, nil, invalidUploadPartsError("The service returned no upload URL for part " + strconv.Itoa(target.PartNumber) + ".")
		}
		_, inReceived := received[target.PartNumber]
		_, inKnown := known[target.PartNumber]
		if inReceived || inKnown {
			return nil, nil, invalidUploadPartsError("The service both received and requested upload for part " + strconv.Itoa(target.PartNumber) + ".")
		}
		if prevURL, dup := urls[target.PartNumber]; dup {
			if prevURL != target.URL {
				return nil, nil, invalidUploadPartsError("The service returned conflicting upload URLs for part " + strconv.Itoa(target.PartNumber) + ".")
			}
			continue
		}
		urls[target.PartNumber] = target.URL
		out = append(out, target)
	}
	if requireAll {
		missing := []string{}
		for _, n := range requested {
			_, inReceived := received[n]
			_, inURLs := urls[n]
			_, inKnown := known[n]
			if !inReceived && !inURLs && !inKnown {
				missing = append(missing, strconv.Itoa(n))
			}
		}
		if len(missing) > 0 {
			return nil, nil, configError("upload_incomplete", "The service did not offer parts "+strings.Join(missing, ", ")+".", "start_new_upload")
		}
	}
	return received, out, nil
}

// Upload sends a file of any size through the multipart upload flow, reading it from r without holding it in
// memory: the parts go straight to object storage on short-lived signed URLs that carry no API key. Write calls it
// for bodies over MaxPutBytes. WaitSeconds does not apply, and Message or BaseVersionID is refused with the
// code upload_unsupported_option before anything is sent, because the upload's completion cannot carry them.
func (s *FilesService) Upload(ctx context.Context, path string, r io.ReaderAt, size int64, params *FileWriteParams, opts ...RequestOption) (*FileWrite, error) {
	if params != nil && (params.Message != "" || params.BaseVersionID != "") {
		// The completion has no query for these, so refuse rather than drop them silently.
		return nil, configError("upload_unsupported_option", "Message and BaseVersionID are not sent with a multipart upload (a file over 16 MiB): the completion cannot carry them.", "fix_request")
	}
	if size < 0 {
		return nil, configError("invalid_upload_size", "The upload size must not be negative.", "fix_request")
	}
	if r == nil {
		return nil, configError("unreadable_source", "The upload reader is nil.", "fix_request")
	}
	p := FileWriteParams{}
	if params != nil {
		p = *params
	}
	spaceID, err := s.c.spaceID(ctx, p.Space)
	if err != nil {
		return nil, err
	}
	sum := sha256.New()
	n, err := io.Copy(sum, io.NewSectionReader(r, 0, size))
	if err != nil {
		return nil, configError("unreadable_source", "Reading the file to upload failed: "+err.Error(), "fix_request")
	}
	if n != size {
		return nil, configError("unreadable_source", "The file ended before the declared upload size.", "fix_request")
	}
	created := &upload{}
	createBody := map[string]any{"path": path, "size": size, "media_type": contentTypeOr(p.ContentType), "checksum_sha256": base64.StdEncoding.EncodeToString(sum.Sum(nil))}
	if _, err := s.c.t.call(ctx, &request{op: opUploadsCreate, pathParams: map[string]string{"space_id": spaceID}}, createBody, created, opts); err != nil {
		return nil, err
	}
	ids := map[string]string{"upload_id": created.ID}
	// The call's own limits apply to every request of the upload. Its headers and its Idempotency-Key belong to the
	// first one alone.
	call := newRequestConfig(opts)
	step := []RequestOption{func(c *requestConfig) { c.timeout, c.maxRetries = call.timeout, call.maxRetries }}
	result, err := s.sendParts(ctx, created, ids, r, size, p, step)
	if err != nil {
		// Leaving the session open only costs storage until it expires, so a failed abort is not the news.
		abortCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 30*time.Second)
		_, _ = s.c.t.do(abortCtx, &request{op: opUploadsAbort, pathParams: ids, repeatable: true}, step, false)
		cancel()
		return nil, err
	}
	return result, nil
}

func (s *FilesService) sendParts(ctx context.Context, up *upload, ids map[string]string, r io.ReaderAt, size int64, p FileWriteParams, step []RequestOption) (*FileWrite, error) {
	if up.PartSize <= 0 {
		return nil, &Error{Code: "invalid_response", Message: "The upload session has no part size.", Retryable: Bool(false), Operation: opUploadsCreate.id}
	}
	var total int
	if size > 0 {
		total64 := (size-1)/up.PartSize + 1
		if total64 > math.MaxInt {
			return nil, &Error{Code: "invalid_response", Message: "The upload requires too many parts.", Retryable: Bool(false), Operation: opUploadsCreate.id}
		}
		total = int(total64)
	}
	etags := map[int]string{}
	var mu sync.Mutex
	for first := 1; first <= total; first += partsPerRequest {
		numbers := []int{}
		for n := first; n < first+partsPerRequest && n <= total; n++ {
			numbers = append(numbers, n)
		}
		targets := &uploadParts{}
		if _, err := s.c.t.call(ctx, &request{op: opUploadsParts, pathParams: ids, repeatable: true}, map[string]any{"part_numbers": numbers}, targets, step); err != nil {
			return nil, err
		}
		received, planTargets, err := planUploadParts(numbers, total, etags, targets, true)
		if err != nil {
			return nil, err
		}
		for n, etag := range received {
			etags[n] = etag
		}
		if len(planTargets) == 0 {
			continue
		}
		work := make(chan int, len(planTargets))
		urls := make(map[int]string, len(planTargets))
		for _, target := range planTargets {
			urls[target.PartNumber] = target.URL
			work <- target.PartNumber
		}
		close(work)
		var wg sync.WaitGroup
		errs := make(chan error, partConcurrency)
		partCtx, cancel := context.WithCancel(ctx)
		for i := 0; i < partConcurrency; i++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for n := range work {
					start := int64(n-1) * up.PartSize
					end := min(size, start+up.PartSize)
					body := make([]byte, end-start)
					if nread, err := r.ReadAt(body, start); (err != nil && !errors.Is(err, io.EOF)) || nread != len(body) {
						msg := "Reading the file to upload failed"
						if err != nil {
							msg += ": " + err.Error()
						} else {
							msg += ": short read"
						}
						errs <- configError("unreadable_source", msg, "fix_request")
						cancel()
						return
					}
					etag, err := s.putPart(partCtx, urls[n], body, targets.RequiredHeaders, step)
					var apiErr *Error
					if err != nil && errors.As(err, &apiErr) && apiErr.Status == 403 {
						// URLs last five minutes, and a slow link can outlive them while waiting its turn.
						fresh := &uploadParts{}
						if _, ferr := s.c.t.call(partCtx, &request{op: opUploadsParts, pathParams: ids, repeatable: true}, map[string]any{"part_numbers": []int{n}}, fresh, step); ferr == nil {
							freshReceived, freshTargets, perr := planUploadParts([]int{n}, total, nil, fresh, false)
							if perr != nil {
								errs <- perr
								cancel()
								return
							}
							if got, ok := freshReceived[n]; ok {
								etag, err = got, nil
							} else if len(freshTargets) > 0 {
								headers := fresh.RequiredHeaders
								if headers == nil {
									headers = targets.RequiredHeaders
								}
								etag, err = s.putPart(partCtx, freshTargets[0].URL, body, headers, step)
							}
						}
					}
					if err != nil {
						errs <- err
						cancel()
						return
					}
					mu.Lock()
					etags[n] = etag
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		cancel()
		close(errs)
		if err := <-errs; err != nil {
			return nil, err
		}
	}
	parts := make([]completedPart, 0, total)
	missing := []string{}
	for n := 1; n <= total; n++ {
		if etag, ok := etags[n]; ok {
			parts = append(parts, completedPart{PartNumber: n, ETag: etag})
		} else {
			missing = append(missing, strconv.Itoa(n))
		}
	}
	if len(missing) > 0 {
		return nil, configError("upload_incomplete", "The service did not offer parts "+strings.Join(missing, ", ")+".", "start_new_upload")
	}
	sort.Slice(parts, func(i, j int) bool { return parts[i].PartNumber < parts[j].PartNumber })
	complete := map[string]any{"parts": parts}
	if p.SessionID != "" {
		complete["session_id"] = p.SessionID
	}
	if ts := formatTime(p.OccurredAt); ts != "" {
		complete["occurred_at"] = ts
	}
	if p.Metadata != nil {
		complete["metadata"] = p.Metadata
	}
	if p.MemoryExclude != nil {
		complete["memory_exclude"] = *p.MemoryExclude
	}
	cr := &request{op: opUploadsComplete, pathParams: ids, header: http.Header{}, repeatable: true}
	if p.IfMatch != "" {
		cr.header.Set("If-Match", p.IfMatch)
	}
	if p.CreateOnly {
		cr.header.Set("If-None-Match", "*")
	}
	out := &FileWrite{}
	meta, err := s.c.t.call(ctx, cr, complete, out, step)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// putPart sends one part to a presigned object-store URL: no API key, only the headers it was signed with.
func (s *FilesService) putPart(ctx context.Context, target string, body []byte, headers map[string]string, step []RequestOption) (string, error) {
	t := s.c.t
	timeout, maxRetries := t.limits(newRequestConfig(step), len(body))
	for count := 0; ; count++ {
		etag, err := s.putPartOnce(ctx, target, body, headers, timeout)
		if err == nil {
			return etag, nil
		}
		var apiErr *Error
		if !errors.As(err, &apiErr) || count >= maxRetries || !(apiErr.Status == 0 || apiErr.Status >= 500 || apiErr.Status == 429) {
			return "", err
		}
		if err := t.sleep(ctx, t.backoff(count)); err != nil {
			return "", err
		}
	}
}

func (s *FilesService) putPartOnce(ctx context.Context, target string, body []byte, headers map[string]string, timeout time.Duration) (string, error) {
	t := s.c.t
	attemptCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(attemptCtx, http.MethodPut, target, bytes.NewReader(body))
	if err != nil {
		return "", configError("invalid_upload_url", "The service returned an unusable upload URL.", "start_new_upload")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := t.http.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		return "", connectionFailure(target, opUploadPart, attemptCtx.Err() != nil, timeout, err)
	}
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, maxErrorBody))
	resp.Body.Close()
	if resp.StatusCode >= 300 {
		e := &Error{Status: resp.StatusCode, Code: "upload_part_" + strconv.Itoa(resp.StatusCode), Message: "Uploading a part failed with " + strconv.Itoa(resp.StatusCode) + ".", Operation: opUploadPart.id}
		return "", e
	}
	etag := resp.Header.Get("ETag")
	if strings.TrimSpace(etag) == "" {
		return "", &Error{Status: resp.StatusCode, Code: "upload_part_no_etag", Message: "The object store returned no ETag for a part.", Retryable: Bool(false), Operation: opUploadPart.id}
	}
	return etag, nil
}

// TreeService lists directories. Reach it as Client.Tree.
type TreeService struct{ c *Client }

// TreeListParams adjust a listing.
type TreeListParams struct {
	ListParams
	Space string
	// Recursive walks everything under the path.
	Recursive bool
	// Branch lists a branch instead of main.
	Branch string
	// Snapshot lists what a snapshot pinned.
	Snapshot string
}

// List lists a directory, by default the root ("" or "/"). params may be nil.
func (s *TreeService) List(path string, params *TreeListParams, opts ...RequestOption) *Pager[TreeNode] {
	p := TreeListParams{}
	if params != nil {
		p = *params
	}
	query := map[string]string{"path": path, "limit": itoa(p.Limit), "branch": p.Branch, "snapshot": p.Snapshot}
	if p.Recursive {
		query["recursive"] = "true"
	}
	return newPager(func(ctx context.Context, cursor string) (*Page[TreeNode], error) {
		spaceID, err := s.c.spaceID(ctx, p.Space)
		if err != nil {
			return nil, err
		}
		return getPage[TreeNode](ctx, s.c.t, opTreeList, map[string]string{"space_id": spaceID}, query, cursor, opts)
	})
}
