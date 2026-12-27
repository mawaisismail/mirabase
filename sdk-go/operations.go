package mirabase

// The operations this SDK calls, as the Developer API specification declares them (method, path template and
// whether the operation takes an Idempotency-Key). Kept in one place so a spec check can compare them.
var (
	opWhoami = &operation{id: "Identity_whoami", method: "GET", path: "/v2/whoami"}

	opSpacesList   = &operation{id: "Spaces_list", method: "GET", path: "/v2/spaces"}
	opSpacesRead   = &operation{id: "Spaces_read", method: "GET", path: "/v2/spaces/{space_id}"}
	opSpacesCreate = &operation{id: "Spaces_create", method: "POST", path: "/v2/spaces", idempotencyKey: true}
	opSpacesEnsure = &operation{id: "Spaces_ensure", method: "PUT", path: "/v2/spaces/{space_id}"}
	opSpacesDelete = &operation{id: "Spaces_delete", method: "DELETE", path: "/v2/spaces/{space_id}", idempotencyKey: true}
	opSpacesUpdate = &operation{id: "Spaces_update", method: "PATCH", path: "/v2/spaces/{space_id}", idempotencyKey: true}

	opFilesWrite    = &operation{id: "Files_write", method: "PUT", path: "/v2/spaces/{space_id}/files", idempotencyKey: true}
	opFilesRead     = &operation{id: "Files_read", method: "GET", path: "/v2/spaces/{space_id}/files"}
	opFilesHead     = &operation{id: "Files_head", method: "HEAD", path: "/v2/spaces/{space_id}/files"}
	opFilesDelete   = &operation{id: "Files_delete", method: "DELETE", path: "/v2/spaces/{space_id}/files"}
	opFilesVersions = &operation{id: "Files_versions", method: "GET", path: "/v2/spaces/{space_id}/files/versions"}
	opFilesDiff     = &operation{id: "Files_diff", method: "GET", path: "/v2/spaces/{space_id}/files/diff"}
	opTreeList      = &operation{id: "Tree_list", method: "GET", path: "/v2/spaces/{space_id}/tree"}
	opChangesList   = &operation{id: "Changes_list", method: "GET", path: "/v2/spaces/{space_id}/changes"}

	opUploadsCreate   = &operation{id: "Uploads_create", method: "POST", path: "/v2/spaces/{space_id}/uploads", idempotencyKey: true}
	opUploadsParts    = &operation{id: "Uploads_parts", method: "POST", path: "/v2/uploads/{upload_id}/parts"}
	opUploadsComplete = &operation{id: "Uploads_complete", method: "POST", path: "/v2/uploads/{upload_id}/complete"}
	opUploadsAbort    = &operation{id: "Uploads_abort", method: "POST", path: "/v2/uploads/{upload_id}/abort"}
	opUploadPart      = &operation{id: "upload_part", method: "PUT", path: "<presigned>"}

	opEntriesList         = &operation{id: "Entries_list", method: "GET", path: "/v2/entries"}
	opEntriesRead         = &operation{id: "Entries_read", method: "GET", path: "/v2/entries/{entry_id}"}
	opEntriesDelete       = &operation{id: "Entries_delete", method: "DELETE", path: "/v2/entries/{entry_id}"}
	opEntriesRestore      = &operation{id: "Entries_restore", method: "POST", path: "/v2/entries/{entry_id}/restore", idempotencyKey: true}
	opEntriesRevert       = &operation{id: "Entries_revert", method: "POST", path: "/v2/entries/{entry_id}/revert", idempotencyKey: true}
	opEntriesListVersions = &operation{id: "Entries_listVersions", method: "GET", path: "/v2/entries/{entry_id}/versions"}
	opEntriesDiff         = &operation{id: "Entries_diff", method: "GET", path: "/v2/entries/{entry_id}/diff"}
	opIngest              = &operation{id: "Ingest_ingest", method: "POST", path: "/v2/spaces/{space_id}/ingest", idempotencyKey: true}

	opSearch          = &operation{id: "Retrieval_search", method: "POST", path: "/v2/retrieval/search", idempotencyKey: true}
	opContext         = &operation{id: "Retrieval_buildContext", method: "POST", path: "/v2/retrieval/context", idempotencyKey: true}
	opContextFeedback = &operation{id: "Retrieval_contextFeedback", method: "POST", path: "/v2/retrieval/context/{pack_id}/feedback"}
	opAnswer          = &operation{id: "Retrieval_answer", method: "POST", path: "/v2/retrieval/answer", idempotencyKey: true}

	opMemoriesList    = &operation{id: "Memories_list", method: "GET", path: "/v2/memories"}
	opMemoriesCreate  = &operation{id: "Memories_create", method: "POST", path: "/v2/memories", idempotencyKey: true}
	opMemoriesRead    = &operation{id: "Memories_read", method: "GET", path: "/v2/memories/{memory_id}"}
	opMemoriesForget  = &operation{id: "Memories_forget", method: "DELETE", path: "/v2/memories/{memory_id}"}
	opMemoriesRestore = &operation{id: "Memories_restore", method: "POST", path: "/v2/memories/{memory_id}/restore"}

	opJobsRead   = &operation{id: "Jobs_read", method: "GET", path: "/v2/jobs/{job_id}"}
	opJobsCancel = &operation{id: "Jobs_cancel", method: "POST", path: "/v2/jobs/{job_id}/cancel"}

	opKeysList   = &operation{id: "ApiKeys_list", method: "GET", path: "/v2/api-keys"}
	opKeysRead   = &operation{id: "ApiKeys_read", method: "GET", path: "/v2/api-keys/{key_id}"}
	opKeysNarrow = &operation{id: "ApiKeys_narrow", method: "PATCH", path: "/v2/api-keys/{key_id}", idempotencyKey: true}

	opManagementKeysList   = &operation{id: "ManagementKeys_list", method: "GET", path: "/v2/management-keys"}
	opManagementKeysCreate = &operation{id: "ManagementKeys_create", method: "POST", path: "/v2/management-keys", idempotencyKey: true}
	opManagementKeysRevoke = &operation{id: "ManagementKeys_revoke", method: "DELETE", path: "/v2/management-keys/{key_id}"}

	opPrincipalsRemove = &operation{id: "Principals_remove", method: "DELETE", path: "/v2/principals/{principal_id}", idempotencyKey: true}
	opSpacesTransfer   = &operation{id: "Spaces_transfer", method: "POST", path: "/v2/spaces/{space_id}/transfer", idempotencyKey: true}

	opBillingBalance = &operation{id: "Billing_balance", method: "GET", path: "/v2/billing/balance"}
	opBillingLedger  = &operation{id: "Billing_ledger", method: "GET", path: "/v2/billing/ledger"}

	opUsage  = &operation{id: "Usage_usage", method: "GET", path: "/v2/usage"}
	opLimits = &operation{id: "Usage_limits", method: "GET", path: "/v2/limits"}
)

// allOperations lists every operation above, for the specification check.
var allOperations = []*operation{
	opWhoami, opSpacesList, opSpacesRead, opSpacesCreate, opSpacesEnsure, opSpacesDelete, opSpacesUpdate,
	opFilesWrite, opFilesRead, opFilesHead, opFilesDelete, opFilesVersions, opFilesDiff, opTreeList, opChangesList,
	opUploadsCreate, opUploadsParts, opUploadsComplete, opUploadsAbort,
	opEntriesList, opEntriesRead, opEntriesDelete, opEntriesRestore, opEntriesRevert, opEntriesListVersions, opEntriesDiff, opIngest,
	opSearch, opContext, opContextFeedback, opAnswer,
	opMemoriesList, opMemoriesCreate, opMemoriesRead, opMemoriesForget, opMemoriesRestore,
	opKeysList, opKeysRead, opKeysNarrow, opManagementKeysList, opManagementKeysCreate, opManagementKeysRevoke,
	opPrincipalsRemove, opSpacesTransfer, opBillingBalance, opBillingLedger, opUsage, opLimits,
	opJobsRead, opJobsCancel,
}
