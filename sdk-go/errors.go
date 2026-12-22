package mirabase

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Error codes worth branching on. The full registry is in the API reference (`x-mirabase-error-codes`); new codes
// can be added, so treat an unknown code by its HTTP status.
const (
	// CodeBalanceInsufficient (402): the account's prepaid token balance cannot pay for this write, model call or
	// answer. Add tokens in the console; reads keep working.
	CodeBalanceInsufficient = "balance_insufficient"
	// CodeKeyTokenLimitReached (402): the API key reached its token limit. An owner or admin raises it in the
	// console, or wait for its period to end.
	CodeKeyTokenLimitReached = "key_token_limit_reached"
	// CodeBudgetExceeded (402): the account reached its monthly token budget.
	CodeBudgetExceeded = "budget_exceeded"
	// CodeRateLimited (429): too many requests; Error.Limit says which limit.
	CodeRateLimited = "rate_limited"
	// CodeNotFound (404): missing, or not visible to this key.
	CodeNotFound = "not_found"
	// CodePreconditionFailed (412): an If-Match did not match; Error.CurrentVersionID is the version to rebase on.
	CodePreconditionFailed = "precondition_failed"
	// CodeAccountPendingApproval (403): the account waits for approval; not retried.
	CodeAccountPendingApproval = "account_pending_approval"

	// Local codes: nothing was sent, or no response came back.

	// CodeConnectionError: the request produced no response (network failure or per-attempt timeout).
	CodeConnectionError = "connection_error"
	// CodeMissingAPIKey: no key was given and MIRABASE_API_KEY is empty.
	CodeMissingAPIKey = "missing_api_key"
	// CodeInvalidAPIKey: the key contains characters that cannot go into a header.
	CodeInvalidAPIKey = "invalid_api_key"
	// CodeInvalidBaseURL: the base URL is not a usable http(s) origin.
	CodeInvalidBaseURL = "invalid_base_url"
	// CodeSpaceRequired: the key has no default Space; name one.
	CodeSpaceRequired = "space_required"
	// CodeInvalidSpaceID: the Space id given to [WithSpace] or [Client.Space] is empty or only white space, or a call's
	// Space field is only white space (a Space field left "" means not given).
	CodeInvalidSpaceID = "invalid_space_id"
	// CodeCursorRepeated: a list returned a next_cursor it had already returned.
	CodeCursorRepeated = "pagination_cursor_repeated"
	// CodeStreamEnded: an answer stream ended before its final event.
	CodeStreamEnded = "stream_ended"
	// CodeEmptySpaces: a Recall named an empty Space list, which would otherwise read every Space. It also matches
	// [ErrValidation], as the service's 422 for space_ids: [] does.
	CodeEmptySpaces = "empty_spaces"
)

// Sentinels for [errors.Is]. An [*Error] matches the sentinel of its HTTP status class.
var (
	ErrValidation      = errors.New("mirabase: invalid request")              // 400, 422
	ErrAuthentication  = errors.New("mirabase: authentication failed")        // 401
	ErrPaymentRequired = errors.New("mirabase: payment required")             // 402: balance, key limit or budget
	ErrPermission      = errors.New("mirabase: permission denied")            // 403
	ErrNotFound        = errors.New("mirabase: not found")                    // 404, 410
	ErrConflict        = errors.New("mirabase: conflict")                     // 409, 412
	ErrRateLimited     = errors.New("mirabase: rate limited")                 // 429
	ErrServer          = errors.New("mirabase: server error")                 // 5xx
	ErrConnection      = errors.New("mirabase: connection failed")            // no response, or a stream cut short
	ErrConfig          = errors.New("mirabase: client configuration invalid") // nothing was sent
)

// FieldError is one problem in a request body, as a 422 lists them.
type FieldError struct {
	// Field is a dotted path such as `messages.0.role`; empty when the problem is the body as a whole.
	Field   string `json:"field,omitempty"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

// MergeConflict is one path main changed under a branch (409 merge_conflict).
type MergeConflict struct {
	Path            string  `json:"path"`
	BaseVersionID   *string `json:"base_version_id"`
	MainVersionID   *string `json:"main_version_id"`
	BranchVersionID *string `json:"branch_version_id"`
}

// Error is every failure: from the API (Status > 0) or local (Status 0: nothing sent, or no response). Branch on
// Code or Action; Message may change.
type Error struct {
	// Status is the HTTP status, or 0 for a local failure.
	Status int
	// Code is the stable machine-readable reason, such as `balance_insufficient`.
	Code string
	// Message is the service's sentence (or the local description).
	Message string
	// Action is the stable name of what to do next, such as `top_up_balance`, when the service gives one.
	Action string
	// DocURL points at the documentation for this failure, when given.
	DocURL string
	// RequestID identifies the request; quote it when you report a problem.
	RequestID string
	// Retryable is the service's own verdict; nil when it gave none.
	Retryable *bool
	// Type is the broad class: invalid_request, authentication, permission, not_found, conflict, rate_limit, server.
	Type string
	// Field is the first offending field on a 422; Errors lists all of them.
	Field  string
	Errors []FieldError
	// Limit names the limit hit on a 429: request_rate, concurrency or task_records.
	Limit string
	// Quota names the quota hit on a quota refusal: writes, storage_bytes, model_tokens, model_spend_micro_usd.
	Quota string
	// RetryAfter is the wait the service asked for (Retry-After); zero when it named none.
	RetryAfter time.Duration
	// CurrentVersionID is present on 412 precondition_failed.
	CurrentVersionID string
	// JobID is present on 409 job_in_flight.
	JobID string
	// Conflicts lists the paths on 409 merge_conflict.
	Conflicts []MergeConflict
	// Operation is the API operation that failed, such as `Files_write`.
	Operation string
	// Body is the raw JSON response body, when there was one.
	Body json.RawMessage

	hasRetryAfter bool
	cause         error
}

// Error renders the service's sentence followed by the code, status, field and request id, so a log line that
// prints only the error is enough. Local errors are their message.
func (e *Error) Error() string {
	if e.Status <= 0 {
		return e.Message
	}
	parts := []string{e.Code, fmt.Sprintf("HTTP %d", e.Status)}
	if e.Field != "" {
		parts = append(parts, "field "+e.Field)
	}
	if e.RequestID != "" {
		parts = append(parts, "request "+e.RequestID)
	}
	return fmt.Sprintf("%s [%s]", e.Message, strings.Join(parts, ", "))
}

// Unwrap returns the underlying network error of a connection failure.
func (e *Error) Unwrap() error { return e.cause }

// Is matches the sentinel of the error's status class (see [ErrNotFound] and the others).
func (e *Error) Is(target error) bool {
	switch target {
	case ErrConnection:
		return e.Status == 0 && e.lostConnection()
	case ErrConfig:
		return e.Status == 0 && !e.lostConnection()
	case ErrServer:
		return e.Status >= 500
	case ErrValidation:
		if e.Status == 0 {
			return e.Code == CodeEmptySpaces
		}
	}
	return statusSentinel(e.Status) == target && target != nil
}

func (e *Error) lostConnection() bool {
	return e.Code == CodeConnectionError || e.Code == CodeStreamEnded
}

func statusSentinel(status int) error {
	switch status {
	case 400, 422:
		return ErrValidation
	case 401:
		return ErrAuthentication
	case 402:
		return ErrPaymentRequired
	case 403:
		return ErrPermission
	case 404, 410:
		return ErrNotFound
	case 409, 412:
		return ErrConflict
	case 429:
		return ErrRateLimited
	}
	return nil
}

// IsRetryable reports whether the failure is transient: the service said so, or it is a connection error, a 429 or a
// 5xx it did not mark otherwise. It does not say a repeat is safe: an answer is a model call and costs again, and a
// DELETE whose first attempt worked reports 404. The client already retries what is safe (reads, and writes that
// carry an Idempotency-Key); repeat anything else yourself only if it cannot apply or cost twice. A 402 is never
// retryable.
func IsRetryable(err error) bool {
	var e *Error
	if !errors.As(err, &e) || e.Status == http.StatusPaymentRequired {
		return false
	}
	if e.Retryable != nil {
		return *e.Retryable
	}
	return e.Status == 0 && e.lostConnection() || e.Status == 429 || e.Status >= 500
}

func configError(code, message, action string) *Error {
	f := false
	return &Error{Code: code, Message: message, Action: action, Retryable: &f}
}

type errorEnvelope struct {
	Error *struct {
		Code             string          `json:"code"`
		Type             string          `json:"type"`
		Status           int             `json:"status"`
		Message          string          `json:"message"`
		RequestID        string          `json:"request_id"`
		Retryable        *bool           `json:"retryable"`
		Field            string          `json:"field"`
		Errors           []FieldError    `json:"errors"`
		Limit            string          `json:"limit"`
		Quota            string          `json:"quota"`
		CurrentVersionID string          `json:"current_version_id"`
		JobID            string          `json:"job_id"`
		Conflicts        []MergeConflict `json:"conflicts"`
		Remediation      *struct {
			Action string `json:"action"`
			DocURL string `json:"doc_url"`
		} `json:"remediation"`
	} `json:"error"`
}

// errorFromBody builds the error for a failed call from its status and its `{"error": {...}}` body. Also what an
// `error` event of a streamed answer becomes.
func errorFromBody(status int, body []byte, op *operation, header http.Header) *Error {
	e := &Error{Status: status, Operation: op.id}
	var envelope errorEnvelope
	if len(body) > 0 && json.Unmarshal(body, &envelope) == nil {
		e.Body = json.RawMessage(body)
	}
	if b := envelope.Error; b != nil {
		e.Code, e.Message, e.Type = b.Code, b.Message, b.Type
		e.RequestID, e.Retryable, e.Field, e.Errors = b.RequestID, b.Retryable, b.Field, b.Errors
		e.Limit, e.Quota, e.CurrentVersionID, e.JobID, e.Conflicts = b.Limit, b.Quota, b.CurrentVersionID, b.JobID, b.Conflicts
		if b.Remediation != nil {
			e.Action, e.DocURL = b.Remediation.Action, b.Remediation.DocURL
		}
	}
	if e.Code == "" {
		e.Code = fmt.Sprintf("http_%d", status)
	}
	if e.Message == "" {
		e.Message = fmt.Sprintf("%s %s failed with %d", op.method, op.path, status)
	}
	if header != nil {
		if e.RequestID == "" {
			e.RequestID = header.Get("X-Request-Id")
		}
		if d, ok := parseRetryAfter(header.Get("Retry-After"), time.Now()); ok {
			e.RetryAfter, e.hasRetryAfter = d, true
		}
	}
	return e
}
