package mirabase_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"

	mirabase "github.com/mirabase/mirabase/sdk-go"
)

// newExampleServer stands in for a Mirabase server, so the examples with an Output comment run without a key. It
// keeps the last file written and answers every search and recall with the same passage.
func newExampleServer() *httptest.Server {
	const passage = `"citation_id":"c1","entry_id":"ent_1","version_id":"ver_1","title":"plan.md","path":"/notes/plan.md","text":"We ship on Friday."`
	var file []byte
	mux := http.NewServeMux()
	handle := func(pattern, body string) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			_, _ = io.WriteString(w, body)
		})
	}
	handle("GET /v2/spaces/default", `{"id":"spc_1","name":"Default","is_default":true}`)
	handle("POST /v2/memories", `{"id":"mem_1","scope":"project","kind":"decision","text":"We ship on Friday.","status":"confirmed"}`)
	handle("POST /v2/retrieval/search", `{"data":[{`+passage+`,"score":0.92,"source_type":"file"}],"trace_id":"trc_1","partial":false}`)
	handle("POST /v2/retrieval/context", `{"pack_id":"pack_1","items":[{`+passage+`,"source":"knowledge"}],"rendered":{"text":"[c1] /notes/plan.md\nWe ship on Friday.\n","tokens":12}}`)
	mux.HandleFunc("PUT /v2/spaces/spc_1/files", func(w http.ResponseWriter, r *http.Request) {
		file, _ = io.ReadAll(r.Body)
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"entry":{"id":"ent_1","file":{"path":"/notes/plan.md"}},"version_id":"ver_1","version_created":true}`)
	})
	mux.HandleFunc("GET /v2/spaces/spc_1/files", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/markdown")
		_, _ = w.Write(file)
	})
	return httptest.NewServer(mux)
}

// Without options, the client reads MIRABASE_API_KEY, and MIRABASE_API_URL when it is set. An option wins over the
// environment.
func ExampleNewClient() {
	mb, err := mirabase.NewClient(mirabase.WithBaseURL("http://127.0.0.1:4010"))
	if errors.Is(err, mirabase.ErrConfig) {
		log.Fatal("set MIRABASE_API_KEY: ", err)
	}
	if err != nil {
		log.Fatal(err)
	}

	hits, err := mb.Search(context.Background(), "when do we ship?", nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(len(hits.Data), "passages")
}

func ExampleFilesService_WriteString() {
	ctx := context.Background()
	server := newExampleServer() // a stand-in; leave out both options below to use your own server and key
	defer server.Close()
	mb, err := mirabase.NewClient(mirabase.WithBaseURL(server.URL), mirabase.WithAPIKey("example-key"))
	if err != nil {
		log.Fatal(err)
	}

	write, err := mb.Files.WriteString(ctx, "/notes/plan.md", "We ship on Friday.", nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("wrote", write.Entry.File.Path, "as", write.VersionID)

	file, err := mb.Files.Read(ctx, "/notes/plan.md", nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(file.Text())
	// Output:
	// wrote /notes/plan.md as ver_1
	// We ship on Friday.
}

func ExampleClient_Search() {
	server := newExampleServer() // a stand-in; leave out both options below to use your own server and key
	defer server.Close()
	mb, err := mirabase.NewClient(mirabase.WithBaseURL(server.URL), mirabase.WithAPIKey("example-key"))
	if err != nil {
		log.Fatal(err)
	}

	hits, err := mb.Search(context.Background(), "when do we ship?", nil)
	if err != nil {
		log.Fatal(err)
	}
	for _, hit := range hits.Data {
		fmt.Printf("%.2f %s: %s\n", hit.Score, hit.Path, hit.Text)
	}
	// Output:
	// 0.92 /notes/plan.md: We ship on Friday.
}

// Remember stores a sentence, and Recall returns context that is ready for a system prompt. The passage here comes from
// a file, so its citation has a path. A remembered sentence has none.
func ExampleClient_Recall() {
	ctx := context.Background()
	server := newExampleServer() // a stand-in; leave out both options below to use your own server and key
	defer server.Close()
	mb, err := mirabase.NewClient(mirabase.WithBaseURL(server.URL), mirabase.WithAPIKey("example-key"))
	if err != nil {
		log.Fatal(err)
	}

	if _, err := mb.Remember(ctx, "We ship on Friday.", nil); err != nil {
		log.Fatal(err)
	}

	recalled, err := mb.Recall(ctx, "When do we ship?", nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(recalled.Text)
	for _, c := range recalled.Citations {
		fmt.Println(c.ID, c.Path)
	}
	// Output:
	// <mirabase_context>
	// [c1] /notes/plan.md
	// We ship on Friday.
	// </mirabase_context>
	// c1 /notes/plan.md
}

// The text so far is a draft that a replace event can withdraw, so keep the final answer. The server needs an LLM.
func ExampleClient_AnswerStream() {
	mb, err := mirabase.NewClient()
	if err != nil {
		log.Fatal(err)
	}

	stream, err := mb.AnswerStream(context.Background(), "When do we ship?", nil)
	if err != nil {
		log.Fatal(err)
	}
	defer stream.Close()
	for stream.Next() {
		switch stream.Event().Type {
		case mirabase.AnswerEventDelta, mirabase.AnswerEventReplace:
			fmt.Printf("\r%s", stream.Text())
		}
	}
	if err := stream.Err(); err != nil {
		log.Fatal(err)
	}

	answer := stream.Final()
	fmt.Println()
	fmt.Println(answer.Status, answer.Answer)
	for _, c := range answer.Citations {
		fmt.Println(c.CitationID, c.Path)
	}
}
