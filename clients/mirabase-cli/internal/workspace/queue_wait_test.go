package workspace

import (
	"testing"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/api"
)

func TestQueueWaitCapsRetryAfter(t *testing.T) {
	for retryAfter, want := range map[time.Duration]time.Duration{
		0:                time.Second,
		60 * time.Second: 60 * time.Second,
		61 * time.Second: 60 * time.Second,
	} {
		if got := queueWait(time.Second, &api.Error{RetryAfter: retryAfter}); got != want {
			t.Errorf("Retry-After %v: wait %v, want %v", retryAfter, got, want)
		}
	}
}
