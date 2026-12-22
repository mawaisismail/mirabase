package workspace

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/journal"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/logx"
	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/pathkey"
)

type qop struct {
	*journal.Op
	at       time.Time
	inflight bool
}

func opTouches(q *journal.Op, p string) bool {
	switch q.Kind {
	case journal.OpRename:
		return pathkey.Within(p, q.Path) || pathkey.Within(q.Path, p) ||
			pathkey.Within(p, q.To) || pathkey.Within(q.To, p)
	case journal.OpDelete:
		return pathkey.Within(p, q.Path) || pathkey.Within(q.Path, p)
	}
	return false
}

// pendingLocked reports whether the path has writes not yet uploaded, including a pending rename or delete of a parent
// directory.
func (w *Workspace) pendingLocked(p string) bool {
	for _, q := range w.queue {
		if q.Path == p || q.To == p || opTouches(q.Op, p) {
			return true
		}
	}
	return false
}

func (w *Workspace) cancelQueuedLocked(q *qop) error {
	if err := w.j.Cancel(q.Seq); err != nil {
		// The journal will still replay this write. Keep it queued and pinned so a retry can cancel it.
		return err
	}
	if q.SHA256 != "" {
		w.store.Unpin(q.SHA256)
	}
	w.removeQueuedLocked(q)
	return nil
}

// coalesceLocked merges op with writes that have not started uploading. An editor saves by writing a temporary file and
// renaming it over the target; without merging, the temporary file would be uploaded too. It returns the operations to
// enqueue, possibly none, and the queued writes they replace.
func (w *Workspace) coalesceLocked(op *journal.Op) (ops []*journal.Op, replaced []*qop) {
	switch op.Kind {
	case journal.OpPut, journal.OpSymlink:
		for i := len(w.queue) - 1; i >= 0; i-- {
			q := w.queue[i]
			if q.inflight {
				break
			}
			if q.Path == op.Path && (q.Kind == journal.OpPut || q.Kind == journal.OpSymlink || q.Kind == journal.OpChmod) {
				if q.Kind != journal.OpChmod {
					op.Created = op.Created || q.Created
				}
				replaced = append(replaced, q)
				continue
			}
			if opTouches(q.Op, op.Path) {
				break
			}
		}
	case journal.OpDelete:
		created := false
		for i := len(w.queue) - 1; i >= 0; i-- {
			q := w.queue[i]
			if q.inflight {
				break
			}
			if q.Path == op.Path && (q.Kind == journal.OpPut || q.Kind == journal.OpSymlink ||
				q.Kind == journal.OpChmod || q.Kind == journal.OpMkdir) {
				replaced = append(replaced, q)
				if q.Kind == journal.OpChmod {
					continue
				}
				created = q.Created
				break
			}
			if opTouches(q.Op, op.Path) {
				break
			}
		}
		if created {
			return nil, replaced
		}
	case journal.OpChmod:
		for i := len(w.queue) - 1; i >= 0; i-- {
			q := w.queue[i]
			if q.inflight {
				break
			}
			if q.Path == op.Path && q.Kind == journal.OpPut {
				next := *q.Op
				next.Mode = op.Mode
				return []*journal.Op{&next}, []*qop{q}
			}
			if opTouches(q.Op, op.Path) {
				break
			}
		}
	case journal.OpRename:
		for i := len(w.queue) - 1; i >= 0; i-- {
			q := w.queue[i]
			if q.inflight {
				break
			}
			if q.Path == op.Path && q.Kind == journal.OpPut {
				next := *q.Op
				next.Path, next.To = op.To, ""
				next.Created = !op.Replace
				if q.Created {
					return []*journal.Op{&next}, []*qop{q}
				}
				return []*journal.Op{{Kind: journal.OpDelete, Path: op.Path}, &next}, []*qop{q}
			}
			if opTouches(q.Op, op.Path) || opTouches(q.Op, op.To) {
				break
			}
		}
	}
	return []*journal.Op{op}, replaced
}

// enqueueLocked coalesces, journals, updates the in-memory tree and wakes the uploader. If journalling fails the tree
// is left unchanged and the error goes back to the writer.
func (w *Workspace) enqueueLocked(op *journal.Op) error {
	applied := *op
	ops, replaced := w.coalesceLocked(op)
	now := time.Now()
	added := make([]*qop, 0, len(ops))
	for _, o := range ops {
		o.Seq = 0
		if err := w.j.Append(o); err != nil {
			// Take back this call's earlier records so the journal again holds only the writes before it.
			for k := len(added) - 1; k >= 0; k-- {
				if e := w.cancelQueuedLocked(added[k]); e != nil {
					logx.Printf("writing the journal failed: %v", e)
				}
			}
			return fmt.Errorf("write journal: %w", err)
		}
		q := &qop{Op: o, at: now}
		w.queue = append(w.queue, q)
		added = append(added, q)
		if o.SHA256 != "" {
			w.store.Pin(o.SHA256)
		}
	}
	// Cancel the replaced writes only after their replacements are in the journal. Until then the old writes are what a
	// restart replays; a crash or a failed cancel in between leaves both, replayed in order: an extra upload, never a
	// lost one. With nothing to append, the first cancel is the write the caller depends on.
	done := len(ops) > 0
	for _, q := range replaced {
		if err := w.cancelQueuedLocked(q); err != nil {
			if !done {
				return fmt.Errorf("write journal: %w", err)
			}
			logx.Printf("writing the journal failed: %v", err)
			continue
		}
		done = true
	}
	w.applyOpLocked(&applied)
	select {
	case w.kick <- struct{}{}:
	default:
	}
	return nil
}

// batchable reports whether a put can go in a files/batch request: a new file (so no mode on the server to keep) of
// mode 644, small enough for one item. Whether the content is UTF-8 text is checked when it is read.
func batchable(op *journal.Op) bool {
	return op.Kind == journal.OpPut && op.Created && normMode(op.Mode) == 0o644 && op.Size <= api.BatchMaxItemSize
}

// nextBatchLocked picks the next writes to send. Consecutive new small files go together in one files/batch request
// (batched is true); otherwise up to maxConcurrentWrites puts run in parallel, or one other operation runs alone.
func (w *Workspace) nextBatchLocked(now time.Time) (batch []*qop, batched bool) {
	seen := map[string]bool{}
	var bytes int64
	young := false
	for _, q := range w.queue {
		if q.inflight {
			return nil, false
		}
		if w.hurry.Load() == 0 && !q.at.IsZero() && now.Sub(q.at) < debounce {
			young = true
			break
		}
		if q.Kind != journal.OpPut {
			if len(batch) == 0 {
				batch = append(batch, q)
			}
			break
		}
		if seen[q.Path] {
			break
		}
		if len(batch) == 0 {
			batched = batchable(q.Op)
		}
		if batched {
			if !batchable(q.Op) || len(batch) == api.BatchMaxItems || bytes+q.Size > api.BatchMaxBytes {
				break
			}
		} else if len(batch) == maxConcurrentWrites {
			break
		}
		seen[q.Path] = true
		bytes += q.Size
		batch = append(batch, q)
	}
	if batched && young && len(batch) < api.BatchMaxItems {
		// Writes are still arriving, as during a scan of a new directory: wait to fill the batch.
		return nil, false
	}
	return batch, batched && len(batch) > 1
}

// executeBatch writes new small files with one files/batch request. A file that is not UTF-8 text goes as a put of
// its own. The result holds one ETag or error per operation.
func (w *Workspace) executeBatch(ctx context.Context, ops []*qop) ([]string, []error) {
	etags := make([]string, len(ops))
	errs := make([]error, len(ops))
	var puts []api.BatchPut
	var idx []int
	for i, q := range ops {
		b, err := os.ReadFile(w.store.ObjectPath(q.SHA256))
		if err != nil {
			errs[i] = fmt.Errorf("read content to upload: %w", err)
			continue
		}
		if !utf8.Valid(b) || bytesContainNUL(b) {
			etags[i], errs[i] = w.putFile(ctx, q.Op)
			continue
		}
		head := b
		if len(head) > 512 {
			head = head[:512]
		}
		puts = append(puts, api.BatchPut{Path: q.Path, Content: string(b), MediaType: mediaType(q.Path, head), OccurredAt: q.OccurredAt})
		idx = append(idx, i)
	}
	if len(puts) == 0 {
		return etags, errs
	}
	// The key names the operations, so a retry of the same batch replays it; a different batch gets a different key.
	idem := fmt.Sprintf("mb-%s-b%d-%d-%d", w.cfg.Meta.Instance, ops[idx[0]].Seq, ops[idx[len(idx)-1]].Seq, len(idx))
	got, itemErrs, err := w.api.BatchFiles(ctx, w.space, w.brch, puts, idem)
	for k, i := range idx {
		if err != nil {
			errs[i] = err
			continue
		}
		etags[i], errs[i] = got[k], itemErrs[k]
	}
	return etags, errs
}

func bytesContainNUL(b []byte) bool {
	for _, c := range b {
		if c == 0 {
			return true
		}
	}
	return false
}

// maxConcurrentWrites matches the server's default write concurrency per Space (4). Exceeding it only earns 429s and
// backoff.
const maxConcurrentWrites = 4

func (w *Workspace) uploadLoop() {
	defer w.wg.Done()
	backoff := time.Second
	for {
		w.mu.Lock()
		batch, batched := w.nextBatchLocked(time.Now())
		empty := len(w.queue) == 0
		for _, q := range batch {
			q.inflight = true
			w.inflight[q.Path]++
			if q.To != "" {
				w.inflight[q.To]++
			}
		}
		w.mu.Unlock()
		if len(batch) == 0 {
			wait := debounce / 2
			if empty {
				wait = time.Second
			}
			select {
			case <-w.ctx.Done():
				return
			case <-w.kick:
			case <-time.After(wait):
			}
			continue
		}
		results := make([]error, len(batch))
		etags := make([]string, len(batch))
		if batched {
			etags, results = w.executeBatch(w.ctx, batch)
		} else {
			var wg sync.WaitGroup
			for i, q := range batch {
				wg.Add(1)
				go func() {
					defer wg.Done()
					etags[i], results[i] = w.execute(w.ctx, q.Op)
				}()
			}
			wg.Wait()
		}
		var wait time.Duration
		retried := false
		progressed := false
		w.mu.Lock()
		for i, q := range batch {
			q.inflight = false
			w.inflight[q.Path]--
			if q.To != "" {
				w.inflight[q.To]--
			}
			err := results[i]
			switch {
			case err == nil:
				progressed = true
				w.finishLocked(q, etags[i])
			case isCanceled(err) || w.ctx.Err() != nil:
				retried = true
			case api.Retryable(err) || api.StatusOf(err) == http.StatusUnauthorized:
				retried = true
				w.lastErr = err
				w.authHeld = api.StatusOf(err) == http.StatusUnauthorized
				wait = queueWait(wait, err)
			default:
				w.failLocked(q, err)
			}
		}
		if !retried {
			w.lastErr = nil
			w.authHeld = false
			backoff = time.Second
		}
		w.saveStateLocked()
		w.cond.Broadcast()
		w.mu.Unlock()
		w.flushDeferred()
		if retried {
			if progressed {
				// A success in the batch shows the server is up and only these operations were refused, so the batch is
				// not a failure.
				backoff = time.Second
			}
			if wait < backoff {
				wait = backoff
			}
			if backoff *= 2; backoff > 30*time.Second {
				backoff = 30 * time.Second
			}
			select {
			case <-w.ctx.Done():
				return
			case <-w.kick:
			case <-time.After(wait):
			}
		}
	}
}

func (w *Workspace) removeQueuedLocked(q *qop) {
	for i, x := range w.queue {
		if x == q {
			w.queue = append(w.queue[:i:i], w.queue[i+1:]...)
			return
		}
	}
}

func (w *Workspace) finishLocked(q *qop, etag string) {
	if err := w.j.Ack(q.Seq); err != nil {
		logx.Printf("writing the journal failed: %v", err)
	}
	w.removeQueuedLocked(q)
	if q.SHA256 != "" {
		w.store.Unpin(q.SHA256)
	}
	switch q.Kind {
	case journal.OpPut:
		w.store.MapETag(etag, q.SHA256)
		rec := w.state.Own[q.Path]
		if rec == nil {
			rec = &ownRecord{}
			w.state.Own[q.Path] = rec
		}
		rec.add(unquote(etag), q.SHA256)
		rec.Confirmed = false
		if n := w.lookupLocked(q.Path); n != nil && n.Kind == KindFile {
			n.Remote = true
			if n.SHA == q.SHA256 {
				n.ETag = etag
			}
		}
	case journal.OpDelete:
		w.clearOwnLocked(q.Path)
	case journal.OpRename:
		w.clearOwnLocked(q.Path)
		w.clearOwnLocked(q.To)
		w.ownMoves = append(w.ownMoves, ownMove{path: q.To, at: time.Now()})
		if n := w.lookupLocked(q.To); n != nil {
			n.Remote = true
		}
	default:
		if n := w.lookupLocked(q.Path); n != nil {
			n.Remote = true
		}
	}
}

func (w *Workspace) clearOwnLocked(p string) {
	for k := range w.state.Own {
		if pathkey.Within(k, p) {
			delete(w.state.Own, k)
		}
	}
}

func (w *Workspace) failLocked(q *qop, err error) {
	logx.Printf("upload failed and was abandoned: %s %s: %v", q.Kind, q.Path, err)
	if e := w.j.Fail(q.Op, logx.Redact(err.Error())); e != nil {
		logx.Printf("writing the journal failed: %v", e)
	}
	w.removeQueuedLocked(q)
	w.failed++
}

func unquote(e string) string {
	if len(e) >= 2 && e[0] == '"' && e[len(e)-1] == '"' {
		return e[1 : len(e)-1]
	}
	return e
}

func (w *Workspace) idem(op *journal.Op, suffix string) string {
	return fmt.Sprintf("mb-%s-%d%s", w.cfg.Meta.Instance, op.Seq, suffix)
}

func (w *Workspace) execute(ctx context.Context, op *journal.Op) (string, error) {
	switch op.Kind {
	case journal.OpPut:
		return w.putFile(ctx, op)
	case journal.OpDelete:
		err := w.api.TreeOps(ctx, w.space, w.brch,
			[]api.TreeOp{{Op: "delete", Path: op.Path, Recursive: op.Recursive}}, w.idem(op, ""))
		if api.StatusOf(err) == http.StatusNotFound {
			return "", nil
		}
		return "", err
	case journal.OpMkdir:
		return "", w.api.TreeOps(ctx, w.space, w.brch, []api.TreeOp{{Op: "mkdir", Path: op.Path}}, w.idem(op, ""))
	case journal.OpSymlink:
		return "", w.api.TreeOps(ctx, w.space, w.brch,
			[]api.TreeOp{{Op: "symlink", Path: op.Path, Target: op.Target}}, w.idem(op, ""))
	case journal.OpChmod:
		return "", w.api.TreeOps(ctx, w.space, w.brch,
			[]api.TreeOp{{Op: "chmod", Path: op.Path, Mode: modeString(op.Mode)}}, w.idem(op, ""))
	case journal.OpRename:
		return "", w.rename(ctx, op)
	}
	return "", fmt.Errorf("unknown operation %s", op.Kind)
}

func (w *Workspace) rename(ctx context.Context, op *journal.Op) error {
	move := api.TreeOp{Op: "move", From: op.Path, To: op.To}
	err := w.api.TreeOps(ctx, w.space, w.brch, []api.TreeOp{move}, w.idem(op, "-m"))
	switch {
	case err == nil:
		return nil
	case api.CodeOf(err) == "path_conflict":
		// The target exists: last writer wins. Delete and move go in one request and are atomic.
		del := api.TreeOp{Op: "delete", Path: op.To}
		err = w.api.TreeOps(ctx, w.space, w.brch, []api.TreeOp{del, move}, w.idem(op, "-dm"))
		if api.StatusOf(err) == http.StatusNotFound {
			return w.api.TreeOps(ctx, w.space, w.brch, []api.TreeOp{move}, w.idem(op, "-m2"))
		}
		return err
	case api.StatusOf(err) == http.StatusNotFound:
		// The source is gone: either an earlier attempt succeeded and its receipt was lost, or another machine deleted
		// it.
		if _, e := w.api.StatTree(ctx, w.space, w.brch, op.To); e == nil {
			return nil
		}
		w.mu.Lock()
		n := w.lookupLocked(op.To)
		var sha string
		var mode uint32
		var size int64
		if n != nil && n.Kind == KindFile && w.store.Has(n.SHA) {
			sha, mode, size = n.SHA, n.Mode, n.Size
		}
		w.mu.Unlock()
		if sha == "" {
			return err
		}
		put := *op
		put.Kind, put.Path, put.To, put.SHA256, put.Mode, put.Size = journal.OpPut, op.To, "", sha, mode, size
		_, e := w.putFile(ctx, &put)
		return e
	}
	return err
}

func mediaType(p string, head []byte) string {
	if t := mime.TypeByExtension(path.Ext(p)); t != "" {
		return t
	}
	return http.DetectContentType(head)
}

func (w *Workspace) putFile(ctx context.Context, op *journal.Op) (string, error) {
	f, err := os.Open(w.store.ObjectPath(op.SHA256))
	if err != nil {
		return "", fmt.Errorf("read content to upload: %w", err)
	}
	defer f.Close()
	head := make([]byte, 512)
	n, _ := f.ReadAt(head, 0)
	mt := mediaType(op.Path, head[:n])
	if op.Size > PutLimit {
		return w.multipart(ctx, op, f, mt)
	}
	return w.api.PutFile(ctx, w.space, w.brch, op.Path, f, op.Size, api.PutOptions{
		Mode: modeString(op.Mode), MediaType: mt, Idem: w.idem(op, ""), OccurredAt: op.OccurredAt,
	})
}

// uploadProgress is persisted so that parts the server already received are not sent again after a kill.
type uploadProgress struct {
	ID    string              `json:"id"`
	Parts map[int]string      `json:"parts"`
	Size  int64               `json:"part_size"`
	Done  []api.CompletedPart `json:"-"`
}

func (w *Workspace) progressPath(op *journal.Op) string {
	return filepath.Join(w.journalDir(), fmt.Sprintf("upload-%d.json", op.Seq))
}

func (w *Workspace) multipart(ctx context.Context, op *journal.Op, f *os.File, mt string) (string, error) {
	sum, err := hex.DecodeString(op.SHA256)
	if err != nil || len(sum) != sha256.Size {
		return "", errors.New("bad sha256")
	}
	pp := w.progressPath(op)
	var pr uploadProgress
	if b, err := os.ReadFile(pp); err == nil {
		_ = json.Unmarshal(b, &pr)
	}
	if pr.ID == "" {
		up, err := w.api.CreateUpload(ctx, w.space, w.brch, op.Path, op.Size, mt,
			base64.StdEncoding.EncodeToString(sum), modeString(op.Mode), w.idem(op, ""))
		if err != nil {
			return "", err
		}
		pr = uploadProgress{ID: up.ID, Size: up.PartSize, Parts: map[int]string{}}
	}
	if pr.Parts == nil {
		pr.Parts = map[int]string{}
	}
	if pr.Size <= 0 {
		return "", errors.New("the server returned no part size")
	}
	total := int((op.Size + pr.Size - 1) / pr.Size)
	var todo []int
	for i := 1; i <= total; i++ {
		if _, ok := pr.Parts[i]; !ok {
			todo = append(todo, i)
		}
	}
	for len(todo) > 0 {
		n := min(len(todo), 32)
		tg, err := w.api.UploadParts(ctx, pr.ID, todo[:n])
		if err != nil {
			return "", err
		}
		for _, t := range tg.Data {
			off := int64(t.PartNumber-1) * pr.Size
			size := min(pr.Size, op.Size-off)
			etag, err := w.api.PutPart(ctx, t.URL, tg.RequiredHeaders, io.NewSectionReader(f, off, size), size)
			if err != nil {
				return "", err
			}
			pr.Parts[t.PartNumber] = etag
			b, _ := json.Marshal(pr)
			if err := atomicWrite(pp, b); err != nil {
				return "", err
			}
		}
		todo = todo[n:]
	}
	parts := make([]api.CompletedPart, 0, total)
	for i := 1; i <= total; i++ {
		parts = append(parts, api.CompletedPart{PartNumber: i, ETag: pr.Parts[i]})
	}
	etag, err := w.api.CompleteUpload(ctx, pr.ID, parts, op.OccurredAt)
	if err != nil {
		return "", err
	}
	os.Remove(pp)
	return etag, nil
}

// queueWait is how long the queue waits after err: the longer of wait and the server's Retry-After. A Retry-After above
// api.MaxRetryAfter is capped, so the queue asks again rather than waiting until it is kicked.
func queueWait(wait time.Duration, err error) time.Duration {
	return max(wait, min(api.RetryAfterOf(err), api.MaxRetryAfter))
}
