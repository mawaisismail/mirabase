// Generated: do not edit. Regenerate with pnpm -C sdk codegen
// spec sha256 7e5b4ceeb6a8e0d512ba6b0b8b0e4f3a26aa4cc5bc8ee63d2784b71200f6690e
// overlay sha256 1265573240827ce9d78cad378c154918faed569cd58de0d4a77d947afac95336
import type { RawResponse, RequestOptions, SendOperation } from "../http.js";
import type { components, operations as Ops } from "./schema.js";

export const operationMeta = {
  ApiKeys_create: {"id":"ApiKeys_create","method":"POST","path":"/v2/api-keys","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  ApiKeys_list: {"id":"ApiKeys_list","method":"GET","path":"/v2/api-keys","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ApiKeys_narrow: {"id":"ApiKeys_narrow","method":"PATCH","path":"/v2/api-keys/{key_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  ApiKeys_read: {"id":"ApiKeys_read","method":"GET","path":"/v2/api-keys/{key_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ApiKeys_reveal: {"id":"ApiKeys_reveal","method":"POST","path":"/v2/api-keys/{key_id}/reveal","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ApiKeys_revoke: {"id":"ApiKeys_revoke","method":"DELETE","path":"/v2/api-keys/{key_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ApiKeys_rotate: {"id":"ApiKeys_rotate","method":"POST","path":"/v2/api-keys/{key_id}/rotate","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Audit_events: {"id":"Audit_events","method":"GET","path":"/v2/audit/events","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Billing_balance: {"id":"Billing_balance","method":"GET","path":"/v2/billing/balance","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Billing_creditNote: {"id":"Billing_creditNote","method":"GET","path":"/v2/billing/refunds/{refund_id}/credit-note","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Billing_invoice: {"id":"Billing_invoice","method":"GET","path":"/v2/billing/payments/{payment_id}/invoice","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Billing_ledger: {"id":"Billing_ledger","method":"GET","path":"/v2/billing/ledger","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_abandon: {"id":"Branches_abandon","method":"DELETE","path":"/v2/spaces/{space_id}/branches/{branch_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_create: {"id":"Branches_create","method":"POST","path":"/v2/spaces/{space_id}/branches","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Branches_createCheckpoint: {"id":"Branches_createCheckpoint","method":"POST","path":"/v2/spaces/{space_id}/branches/{branch_id}/checkpoints","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Branches_diff: {"id":"Branches_diff","method":"GET","path":"/v2/spaces/{space_id}/branches/{branch_id}/diff","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_getObject: {"id":"Branches_getObject","method":"GET","path":"/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Branches_headObject: {"id":"Branches_headObject","method":"HEAD","path":"/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Branches_list: {"id":"Branches_list","method":"GET","path":"/v2/spaces/{space_id}/branches","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_listCheckpoints: {"id":"Branches_listCheckpoints","method":"GET","path":"/v2/spaces/{space_id}/branches/{branch_id}/checkpoints","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_merge: {"id":"Branches_merge","method":"POST","path":"/v2/spaces/{space_id}/branches/{branch_id}/merge","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Branches_putObject: {"id":"Branches_putObject","method":"PUT","path":"/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}","stage":"live","idempotencyKey":false,"bodyKind":"bytes","responseKind":"json"},
  Branches_read: {"id":"Branches_read","method":"GET","path":"/v2/spaces/{space_id}/branches/{branch_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Branches_rollback: {"id":"Branches_rollback","method":"POST","path":"/v2/spaces/{space_id}/branches/{branch_id}/rollback","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Branches_update: {"id":"Branches_update","method":"PATCH","path":"/v2/spaces/{space_id}/branches/{branch_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Changes_activity: {"id":"Changes_activity","method":"GET","path":"/v2/spaces/{space_id}/activity","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Changes_list: {"id":"Changes_list","method":"GET","path":"/v2/spaces/{space_id}/changes","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Discovery_llms: {"id":"Discovery_llms","method":"GET","path":"/llms.txt","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"text"},
  Discovery_openapi: {"id":"Discovery_openapi","method":"GET","path":"/v2/openapi.yaml","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"text"},
  Dossiers_entry: {"id":"Dossiers_entry","method":"GET","path":"/v2/entries/{entry_id}/dossier","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Dossiers_file: {"id":"Dossiers_file","method":"GET","path":"/v2/spaces/{space_id}/files/dossier","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_card: {"id":"Entries_card","method":"GET","path":"/v2/entries/{entry_id}/card","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_content: {"id":"Entries_content","method":"GET","path":"/v2/entries/{entry_id}/content","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Entries_contentUrl: {"id":"Entries_contentUrl","method":"GET","path":"/v2/entries/{entry_id}/content-url","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_delete: {"id":"Entries_delete","method":"DELETE","path":"/v2/entries/{entry_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_diff: {"id":"Entries_diff","method":"GET","path":"/v2/entries/{entry_id}/diff","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_lineage: {"id":"Entries_lineage","method":"GET","path":"/v2/entries/{entry_id}/lineage","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_list: {"id":"Entries_list","method":"GET","path":"/v2/entries","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_listCopies: {"id":"Entries_listCopies","method":"GET","path":"/v2/entries/{entry_id}/copies","stage":"planned","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_listVersions: {"id":"Entries_listVersions","method":"GET","path":"/v2/entries/{entry_id}/versions","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_processing: {"id":"Entries_processing","method":"GET","path":"/v2/entries/{entry_id}/processing","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_purge: {"id":"Entries_purge","method":"POST","path":"/v2/entries/{entry_id}/purge","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Entries_read: {"id":"Entries_read","method":"GET","path":"/v2/entries/{entry_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_readVersion: {"id":"Entries_readVersion","method":"GET","path":"/v2/entries/{entry_id}/versions/{version_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Entries_reprocess: {"id":"Entries_reprocess","method":"POST","path":"/v2/entries/{entry_id}/reprocess","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Entries_restore: {"id":"Entries_restore","method":"POST","path":"/v2/entries/{entry_id}/restore","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Entries_revert: {"id":"Entries_revert","method":"POST","path":"/v2/entries/{entry_id}/revert","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Entries_update: {"id":"Entries_update","method":"PATCH","path":"/v2/entries/{entry_id}","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Entries_updateVersionMessage: {"id":"Entries_updateVersionMessage","method":"PATCH","path":"/v2/entries/{entry_id}/versions/{version_id}/message","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Files_batch: {"id":"Files_batch","method":"POST","path":"/v2/spaces/{space_id}/files/batch","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Files_card: {"id":"Files_card","method":"GET","path":"/v2/spaces/{space_id}/files/card","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_contentUrl: {"id":"Files_contentUrl","method":"GET","path":"/v2/spaces/{space_id}/files/content-url","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_delete: {"id":"Files_delete","method":"DELETE","path":"/v2/spaces/{space_id}/files","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_diff: {"id":"Files_diff","method":"GET","path":"/v2/spaces/{space_id}/files/diff","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_head: {"id":"Files_head","method":"HEAD","path":"/v2/spaces/{space_id}/files","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Files_lineage: {"id":"Files_lineage","method":"GET","path":"/v2/spaces/{space_id}/files/lineage","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_patch: {"id":"Files_patch","method":"PATCH","path":"/v2/spaces/{space_id}/files","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Files_read: {"id":"Files_read","method":"GET","path":"/v2/spaces/{space_id}/files","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"raw"},
  Files_revert: {"id":"Files_revert","method":"POST","path":"/v2/spaces/{space_id}/files/revert","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Files_versions: {"id":"Files_versions","method":"GET","path":"/v2/spaces/{space_id}/files/versions","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Files_write: {"id":"Files_write","method":"PUT","path":"/v2/spaces/{space_id}/files","stage":"live","idempotencyKey":true,"bodyKind":"bytes","responseKind":"json"},
  ForgetRequests_list: {"id":"ForgetRequests_list","method":"GET","path":"/v2/forget-requests","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ForgetRequests_undo: {"id":"ForgetRequests_undo","method":"POST","path":"/v2/forget-requests/{request_id}/undo","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Identity_whoami: {"id":"Identity_whoami","method":"GET","path":"/v2/whoami","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Ingest_ingest: {"id":"Ingest_ingest","method":"POST","path":"/v2/spaces/{space_id}/ingest","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Jobs_cancel: {"id":"Jobs_cancel","method":"POST","path":"/v2/jobs/{job_id}/cancel","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Jobs_read: {"id":"Jobs_read","method":"GET","path":"/v2/jobs/{job_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Knowledge_aggregate: {"id":"Knowledge_aggregate","method":"POST","path":"/v2/spaces/{space_id}/knowledge/tables/{entry_id}/aggregate","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Knowledge_entities: {"id":"Knowledge_entities","method":"GET","path":"/v2/spaces/{space_id}/knowledge/entities","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Knowledge_entity: {"id":"Knowledge_entity","method":"GET","path":"/v2/knowledge/entities/{entity_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Knowledge_get: {"id":"Knowledge_get","method":"GET","path":"/v2/knowledge/items/{item_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Knowledge_items: {"id":"Knowledge_items","method":"GET","path":"/v2/spaces/{space_id}/knowledge/items","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Knowledge_map: {"id":"Knowledge_map","method":"GET","path":"/v2/spaces/{space_id}/knowledge","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ManagementKeys_create: {"id":"ManagementKeys_create","method":"POST","path":"/v2/management-keys","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  ManagementKeys_list: {"id":"ManagementKeys_list","method":"GET","path":"/v2/management-keys","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  ManagementKeys_revoke: {"id":"ManagementKeys_revoke","method":"DELETE","path":"/v2/management-keys/{key_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Mcp_handshake: {"id":"Mcp_handshake","method":"GET","path":"/mcp","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Mcp_rpc: {"id":"Mcp_rpc","method":"POST","path":"/mcp","stage":"live","idempotencyKey":false,"bodyKind":"bytes","responseKind":"text"},
  McpToolsets_fullHandshake: {"id":"McpToolsets_fullHandshake","method":"GET","path":"/mcp/full","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  McpToolsets_fullRpc: {"id":"McpToolsets_fullRpc","method":"POST","path":"/mcp/full","stage":"live","idempotencyKey":false,"bodyKind":"bytes","responseKind":"text"},
  McpToolsets_leanHandshake: {"id":"McpToolsets_leanHandshake","method":"GET","path":"/mcp/lean","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  McpToolsets_leanRpc: {"id":"McpToolsets_leanRpc","method":"POST","path":"/mcp/lean","stage":"live","idempotencyKey":false,"bodyKind":"bytes","responseKind":"text"},
  Memories_correct: {"id":"Memories_correct","method":"POST","path":"/v2/memories/{memory_id}/correct","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Memories_create: {"id":"Memories_create","method":"POST","path":"/v2/memories","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Memories_forget: {"id":"Memories_forget","method":"DELETE","path":"/v2/memories/{memory_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_list: {"id":"Memories_list","method":"GET","path":"/v2/memories","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_provenance: {"id":"Memories_provenance","method":"GET","path":"/v2/memories/{memory_id}/provenance","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_read: {"id":"Memories_read","method":"GET","path":"/v2/memories/{memory_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_restore: {"id":"Memories_restore","method":"POST","path":"/v2/memories/{memory_id}/restore","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_review: {"id":"Memories_review","method":"POST","path":"/v2/memories/{memory_id}/review","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Memories_undo: {"id":"Memories_undo","method":"POST","path":"/v2/memories/{memory_id}/undo","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Memories_update: {"id":"Memories_update","method":"PATCH","path":"/v2/memories/{memory_id}","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  MemoryDreams_actions: {"id":"MemoryDreams_actions","method":"GET","path":"/v2/memory/dreams/{dream_id}/actions","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryDreams_judgments: {"id":"MemoryDreams_judgments","method":"GET","path":"/v2/memory/dreams/{dream_id}/judgments","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryDreams_list: {"id":"MemoryDreams_list","method":"GET","path":"/v2/spaces/{space_id}/memory/dreams","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryDreams_read: {"id":"MemoryDreams_read","method":"GET","path":"/v2/memory/dreams/{dream_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryDreams_start: {"id":"MemoryDreams_start","method":"POST","path":"/v2/spaces/{space_id}/memory/dreams","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  MemoryDreams_undo: {"id":"MemoryDreams_undo","method":"POST","path":"/v2/memory/dreams/{dream_id}/undo","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  MemoryProposals_approve: {"id":"MemoryProposals_approve","method":"POST","path":"/v2/memory/proposals/{proposal_id}/approve","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  MemoryProposals_list: {"id":"MemoryProposals_list","method":"GET","path":"/v2/spaces/{space_id}/memory/proposals","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryProposals_read: {"id":"MemoryProposals_read","method":"GET","path":"/v2/memory/proposals/{proposal_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemoryProposals_reject: {"id":"MemoryProposals_reject","method":"POST","path":"/v2/memory/proposals/{proposal_id}/reject","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  MemoryRelations_graph: {"id":"MemoryRelations_graph","method":"POST","path":"/v2/spaces/{space_id}/memory/graph","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  MemoryRelations_related: {"id":"MemoryRelations_related","method":"GET","path":"/v2/memories/{memory_id}/related","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemorySettings_read: {"id":"MemorySettings_read","method":"GET","path":"/v2/spaces/{space_id}/memory/settings","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  MemorySettings_update: {"id":"MemorySettings_update","method":"PATCH","path":"/v2/spaces/{space_id}/memory/settings","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Principals_create: {"id":"Principals_create","method":"POST","path":"/v2/principals","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Principals_list: {"id":"Principals_list","method":"GET","path":"/v2/principals","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Principals_read: {"id":"Principals_read","method":"GET","path":"/v2/principals/{principal_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Principals_remove: {"id":"Principals_remove","method":"DELETE","path":"/v2/principals/{principal_id}","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Principals_update: {"id":"Principals_update","method":"PATCH","path":"/v2/principals/{principal_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Profiles_read: {"id":"Profiles_read","method":"GET","path":"/v2/spaces/{space_id}/profile","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Proposals_approve: {"id":"Proposals_approve","method":"POST","path":"/v2/proposals/{proposal_id}/approve","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Proposals_diff: {"id":"Proposals_diff","method":"GET","path":"/v2/proposals/{proposal_id}/diff","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Proposals_list: {"id":"Proposals_list","method":"GET","path":"/v2/spaces/{space_id}/proposals","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Proposals_read: {"id":"Proposals_read","method":"GET","path":"/v2/proposals/{proposal_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Proposals_reject: {"id":"Proposals_reject","method":"POST","path":"/v2/proposals/{proposal_id}/reject","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Proposals_withdraw: {"id":"Proposals_withdraw","method":"POST","path":"/v2/proposals/{proposal_id}/withdraw","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  RequestLogs_get: {"id":"RequestLogs_get","method":"GET","path":"/v2/request-logs/{log_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  RequestLogs_list: {"id":"RequestLogs_list","method":"GET","path":"/v2/request-logs","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  RequestLogs_trace: {"id":"RequestLogs_trace","method":"GET","path":"/v2/retrieval/traces/{trace_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Retrieval_answer: {"id":"Retrieval_answer","method":"POST","path":"/v2/retrieval/answer","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Retrieval_buildContext: {"id":"Retrieval_buildContext","method":"POST","path":"/v2/retrieval/context","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Retrieval_contextFeedback: {"id":"Retrieval_contextFeedback","method":"POST","path":"/v2/retrieval/context/{pack_id}/feedback","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"none"},
  Retrieval_search: {"id":"Retrieval_search","method":"POST","path":"/v2/retrieval/search","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Snapshots_create: {"id":"Snapshots_create","method":"POST","path":"/v2/spaces/{space_id}/snapshots","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Snapshots_delete: {"id":"Snapshots_delete","method":"DELETE","path":"/v2/snapshots/{snapshot_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"none"},
  Snapshots_list: {"id":"Snapshots_list","method":"GET","path":"/v2/spaces/{space_id}/snapshots","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Snapshots_read: {"id":"Snapshots_read","method":"GET","path":"/v2/snapshots/{snapshot_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Spaces_create: {"id":"Spaces_create","method":"POST","path":"/v2/spaces","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Spaces_delete: {"id":"Spaces_delete","method":"DELETE","path":"/v2/spaces/{space_id}","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Spaces_ensure: {"id":"Spaces_ensure","method":"PUT","path":"/v2/spaces/{space_id}","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Spaces_list: {"id":"Spaces_list","method":"GET","path":"/v2/spaces","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Spaces_listMembers: {"id":"Spaces_listMembers","method":"GET","path":"/v2/spaces/{space_id}/members","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Spaces_processing: {"id":"Spaces_processing","method":"GET","path":"/v2/spaces/{space_id}/processing","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Spaces_read: {"id":"Spaces_read","method":"GET","path":"/v2/spaces/{space_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Spaces_removeMember: {"id":"Spaces_removeMember","method":"DELETE","path":"/v2/spaces/{space_id}/members/{principal_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"none"},
  Spaces_setMember: {"id":"Spaces_setMember","method":"PUT","path":"/v2/spaces/{space_id}/members/{principal_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Spaces_transfer: {"id":"Spaces_transfer","method":"POST","path":"/v2/spaces/{space_id}/transfer","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Spaces_update: {"id":"Spaces_update","method":"PATCH","path":"/v2/spaces/{space_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Tasks_recordTask: {"id":"Tasks_recordTask","method":"POST","path":"/v2/spaces/{space_id}/tasks","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Transfers_archiveUrl: {"id":"Transfers_archiveUrl","method":"GET","path":"/v2/jobs/{job_id}/content-url","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Transfers_createExport: {"id":"Transfers_createExport","method":"POST","path":"/v2/spaces/{space_id}/exports","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Transfers_createFork: {"id":"Transfers_createFork","method":"POST","path":"/v2/spaces/{space_id}/forks","stage":"planned","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Transfers_createImport: {"id":"Transfers_createImport","method":"POST","path":"/v2/spaces/{space_id}/imports","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Trash_purge: {"id":"Trash_purge","method":"POST","path":"/v2/spaces/{space_id}/trash/purge","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Tree_list: {"id":"Tree_list","method":"GET","path":"/v2/spaces/{space_id}/tree","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Tree_operations: {"id":"Tree_operations","method":"POST","path":"/v2/spaces/{space_id}/tree/operations","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Uploads_abort: {"id":"Uploads_abort","method":"POST","path":"/v2/uploads/{upload_id}/abort","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"none"},
  Uploads_complete: {"id":"Uploads_complete","method":"POST","path":"/v2/uploads/{upload_id}/complete","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Uploads_create: {"id":"Uploads_create","method":"POST","path":"/v2/spaces/{space_id}/uploads","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Uploads_parts: {"id":"Uploads_parts","method":"POST","path":"/v2/uploads/{upload_id}/parts","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Usage_limits: {"id":"Usage_limits","method":"GET","path":"/v2/limits","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Usage_queue: {"id":"Usage_queue","method":"GET","path":"/v2/queue","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Usage_usage: {"id":"Usage_usage","method":"GET","path":"/v2/usage","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Usage_usageHistory: {"id":"Usage_usageHistory","method":"GET","path":"/v2/usage/history","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Usage_usageHistoryExport: {"id":"Usage_usageHistoryExport","method":"GET","path":"/v2/usage/history/export","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"text"},
  UsageControl_acknowledge: {"id":"UsageControl_acknowledge","method":"POST","path":"/v2/billing/alerts/{alert_id}/acknowledge","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  UsageControl_acknowledgeAll: {"id":"UsageControl_acknowledgeAll","method":"POST","path":"/v2/billing/alerts/acknowledge","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  UsageControl_alerts: {"id":"UsageControl_alerts","method":"GET","path":"/v2/billing/alerts","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  UsageControl_controls: {"id":"UsageControl_controls","method":"GET","path":"/v2/billing/controls","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  UsageControl_exportUsage: {"id":"UsageControl_exportUsage","method":"GET","path":"/v2/billing/usage/export","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"text"},
  UsageControl_prices: {"id":"UsageControl_prices","method":"GET","path":"/v2/billing/prices","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  UsageControl_usage: {"id":"UsageControl_usage","method":"GET","path":"/v2/billing/usage","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Versions_batchStatus: {"id":"Versions_batchStatus","method":"POST","path":"/v2/versions/batch-status","stage":"live","idempotencyKey":false,"bodyKind":"json","responseKind":"json"},
  Versions_status: {"id":"Versions_status","method":"GET","path":"/v2/versions/{version_id}/status","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Webhooks_create: {"id":"Webhooks_create","method":"POST","path":"/v2/spaces/{space_id}/webhooks","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
  Webhooks_delete: {"id":"Webhooks_delete","method":"DELETE","path":"/v2/webhooks/{webhook_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"none"},
  Webhooks_deliveries: {"id":"Webhooks_deliveries","method":"GET","path":"/v2/webhooks/{webhook_id}/deliveries","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Webhooks_list: {"id":"Webhooks_list","method":"GET","path":"/v2/spaces/{space_id}/webhooks","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Webhooks_read: {"id":"Webhooks_read","method":"GET","path":"/v2/webhooks/{webhook_id}","stage":"live","idempotencyKey":false,"bodyKind":"none","responseKind":"json"},
  Webhooks_rotateSecret: {"id":"Webhooks_rotateSecret","method":"POST","path":"/v2/webhooks/{webhook_id}/rotate-secret","stage":"live","idempotencyKey":true,"bodyKind":"none","responseKind":"json"},
  Webhooks_update: {"id":"Webhooks_update","method":"PATCH","path":"/v2/webhooks/{webhook_id}","stage":"live","idempotencyKey":true,"bodyKind":"json","responseKind":"json"},
} as const;

export type OperationId = keyof typeof operationMeta;

export type AccountQueue = components["schemas"]["DevAccountQueue"];
export type Acknowledged = components["schemas"]["DevAcknowledged"];
export type ActivityActor = components["schemas"]["DevActivityActor"];
export type ActivityFile = components["schemas"]["DevActivityFile"];
export type AlertTestResult = components["schemas"]["DevAlertTestResult"];
export type AlertWebhook = components["schemas"]["DevAlertWebhook"];
export type AlertWebhookRequest = components["schemas"]["DevAlertWebhookRequest"];
export type Answer = components["schemas"]["DevAnswer"];
export type AnswerAbstainReason = components["schemas"]["DevAnswerAbstainReason"];
export type AnswerCitation = components["schemas"]["DevAnswerCitation"];
export type AnswerEvidence = components["schemas"]["DevAnswerEvidence"];
export type AnswerExplain = components["schemas"]["DevAnswerExplain"];
export type AnswerRequest = components["schemas"]["DevAnswerRequest"];
export type AnswerSentence = components["schemas"]["DevAnswerSentence"];
export type AnswerStatus = components["schemas"]["DevAnswerStatus"];
export type AnswerStreamDelta = components["schemas"]["DevAnswerStreamDelta"];
export type AnswerStreamReplace = components["schemas"]["DevAnswerStreamReplace"];
export type AnswerStreamStart = components["schemas"]["DevAnswerStreamStart"];
export type AnswerTurn = components["schemas"]["DevAnswerTurn"];
export type ApiKey = components["schemas"]["DevApiKey"];
export type ApplicabilityCue = components["schemas"]["DevApplicabilityCue"];
export type ApproveProposalRequest = components["schemas"]["DevApproveProposalRequest"];
export type Archive = components["schemas"]["DevArchive"];
export type ArchiveUrl = components["schemas"]["DevArchiveUrl"];
export type AsOfMode = components["schemas"]["DevAsOfMode"];
export type AuditEvent = components["schemas"]["DevAuditEvent"];
export type AuditOutcome = components["schemas"]["DevAuditOutcome"];
export type Backlog = components["schemas"]["DevBacklog"];
export type BatchStatusRequest = components["schemas"]["DevBatchStatusRequest"];
export type BatchStatusResponse = components["schemas"]["DevBatchStatusResponse"];
export type BillingAlert = components["schemas"]["DevBillingAlert"];
export type BillingAlertPage = components["schemas"]["DevBillingAlertPage"];
export type BillingBalance = components["schemas"]["DevBillingBalance"];
export type BillingCheckout = components["schemas"]["DevBillingCheckout"];
export type BillingControls = components["schemas"]["DevBillingControls"];
export type BillingControlsUpdate = components["schemas"]["DevBillingControlsUpdate"];
export type Branch = components["schemas"]["DevBranch"];
export type BranchChange = components["schemas"]["DevBranchChange"];
export type BranchChangeFeed = components["schemas"]["DevBranchChangeFeed"];
export type BranchDiffItem = components["schemas"]["DevBranchDiffItem"];
export type BranchDiffOp = components["schemas"]["DevBranchDiffOp"];
export type BranchFileDeletion = components["schemas"]["DevBranchFileDeletion"];
export type BranchFileMeta = components["schemas"]["DevBranchFileMeta"];
export type BranchFileText = components["schemas"]["DevBranchFileText"];
export type BranchFileWrite = components["schemas"]["DevBranchFileWrite"];
export type BranchNodeKind = components["schemas"]["DevBranchNodeKind"];
export type BranchObject = components["schemas"]["DevBranchObject"];
export type BranchRef = components["schemas"]["DevBranchRef"];
export type BranchState = components["schemas"]["DevBranchState"];
export type Capability = components["schemas"]["DevCapability"];
export type Change = components["schemas"]["DevChange"];
export type ChangeFeed = components["schemas"]["DevChangeFeed"];
export type ChangeOp = components["schemas"]["DevChangeOp"];
export type ChangeWrittenBy = components["schemas"]["DevChangeWrittenBy"];
export type Checkpoint = components["schemas"]["DevCheckpoint"];
export type CheckpointGit = components["schemas"]["DevCheckpointGit"];
export type CompleteUploadRequest = components["schemas"]["DevCompleteUploadRequest"];
export type CompletedPart = components["schemas"]["DevCompletedPart"];
export type ContentUrl = components["schemas"]["DevContentUrl"];
export type ContentView = components["schemas"]["DevContentView"];
export type ContentWindow = components["schemas"]["DevContentWindow"];
export type ContentWindowHeading = components["schemas"]["DevContentWindowHeading"];
export type ContextChange = components["schemas"]["DevContextChange"];
export type ContextFeedbackRequest = components["schemas"]["DevContextFeedbackRequest"];
export type ContextFlag = components["schemas"]["DevContextFlag"];
export type ContextItem = components["schemas"]["DevContextItem"];
export type ContextOmitted = components["schemas"]["DevContextOmitted"];
export type ContextPurpose = components["schemas"]["DevContextPurpose"];
export type ContextRendered = components["schemas"]["DevContextRendered"];
export type ContextRequest = components["schemas"]["DevContextRequest"];
export type ContextResponse = components["schemas"]["DevContextResponse"];
export type ContextRoute = components["schemas"]["DevContextRoute"];
export type ContextRouteSource = components["schemas"]["DevContextRouteSource"];
export type ContextScopeUsed = components["schemas"]["DevContextScopeUsed"];
export type ContextSource = components["schemas"]["DevContextSource"];
export type ContextTier = components["schemas"]["DevContextTier"];
export type ContextWeights = components["schemas"]["DevContextWeights"];
export type ConversationContentPart = components["schemas"]["DevConversationContentPart"];
export type ConversationFile = components["schemas"]["DevConversationFile"];
export type ConversationImageUrl = components["schemas"]["DevConversationImageUrl"];
export type ConversationMessage = components["schemas"]["DevConversationMessage"];
export type CorrectMemoryRequest = components["schemas"]["DevCorrectMemoryRequest"];
export type CreateApiKeyRequest = components["schemas"]["DevCreateApiKeyRequest"];
export type CreateBranchRequest = components["schemas"]["DevCreateBranchRequest"];
export type CreateCheckpointRequest = components["schemas"]["DevCreateCheckpointRequest"];
export type CreateExportRequest = components["schemas"]["DevCreateExportRequest"];
export type CreateForkRequest = components["schemas"]["DevCreateForkRequest"];
export type CreateImportRequest = components["schemas"]["DevCreateImportRequest"];
export type CreateManagementKeyRequest = components["schemas"]["DevCreateManagementKeyRequest"];
export type CreateMemoryRequest = components["schemas"]["DevCreateMemoryRequest"];
export type CreatePrincipalRequest = components["schemas"]["DevCreatePrincipalRequest"];
export type CreateSnapshotRequest = components["schemas"]["DevCreateSnapshotRequest"];
export type CreateSpaceRequest = components["schemas"]["DevCreateSpaceRequest"];
export type CreateUploadRequest = components["schemas"]["DevCreateUploadRequest"];
export type CreateWebhookRequest = components["schemas"]["DevCreateWebhookRequest"];
export type CreatedWebhook = components["schemas"]["DevCreatedWebhook"];
export type Cursor = components["schemas"]["DevCursor"];
export type DiffBasis = components["schemas"]["DevDiffBasis"];
export type DiffOmitted = components["schemas"]["DevDiffOmitted"];
export type DistillCoverage = components["schemas"]["DevDistillCoverage"];
export type DossierFactCounts = components["schemas"]["DevDossierFactCounts"];
export type DossierFactTimes = components["schemas"]["DevDossierFactTimes"];
export type DossierJob = components["schemas"]["DevDossierJob"];
export type DossierMemoryServed = components["schemas"]["DevDossierMemoryServed"];
export type DossierMetadata = components["schemas"]["DevDossierMetadata"];
export type DossierOperation = components["schemas"]["DevDossierOperation"];
export type DossierOutputs = components["schemas"]["DevDossierOutputs"];
export type DossierProcessing = components["schemas"]["DevDossierProcessing"];
export type DossierProcessor = components["schemas"]["DevDossierProcessor"];
export type DossierReads = components["schemas"]["DevDossierReads"];
export type DossierRelation = components["schemas"]["DevDossierRelation"];
export type DossierRelationRule = components["schemas"]["DevDossierRelationRule"];
export type DossierRetrievals = components["schemas"]["DevDossierRetrievals"];
export type DossierStatedDates = components["schemas"]["DevDossierStatedDates"];
export type DossierStoredBy = components["schemas"]["DevDossierStoredBy"];
export type DossierTable = components["schemas"]["DevDossierTable"];
export type DossierTime = components["schemas"]["DevDossierTime"];
export type DossierUsage = components["schemas"]["DevDossierUsage"];
export type DossierUsageGroup = components["schemas"]["DevDossierUsageGroup"];
export type DossierVersion = components["schemas"]["DevDossierVersion"];
export type DossierWithheld = components["schemas"]["DevDossierWithheld"];
export type Dream = components["schemas"]["DevDream"];
export type DreamAction = components["schemas"]["DevDreamAction"];
export type DreamActionKind = components["schemas"]["DevDreamActionKind"];
export type DreamActionReason = components["schemas"]["DevDreamActionReason"];
export type DreamActionState = components["schemas"]["DevDreamActionState"];
export type DreamCounts = components["schemas"]["DevDreamCounts"];
export type DreamD4Report = components["schemas"]["DevDreamD4Report"];
export type DreamD4SkipReason = components["schemas"]["DevDreamD4SkipReason"];
export type DreamJudgment = components["schemas"]["DevDreamJudgment"];
export type DreamJudgmentDiscardReason = components["schemas"]["DevDreamJudgmentDiscardReason"];
export type DreamJudgmentOutcome = components["schemas"]["DevDreamJudgmentOutcome"];
export type DreamScope = components["schemas"]["DevDreamScope"];
export type DreamStatus = components["schemas"]["DevDreamStatus"];
export type DreamTrigger = components["schemas"]["DevDreamTrigger"];
export type DreamView = components["schemas"]["DevDreamView"];
export type EmptyRequest = components["schemas"]["DevEmptyRequest"];
export type Enrichment = components["schemas"]["DevEnrichment"];
export type EnrichmentState = components["schemas"]["DevEnrichmentState"];
export type EnsureSpaceRequest = components["schemas"]["DevEnsureSpaceRequest"];
export type Entry = components["schemas"]["DevEntry"];
export type EntryAccess = components["schemas"]["DevEntryAccess"];
export type EntryContent = components["schemas"]["DevEntryContent"];
export type EntryCopy = components["schemas"]["DevEntryCopy"];
export type EntryFile = components["schemas"]["DevEntryFile"];
export type EntryKnowledge = components["schemas"]["DevEntryKnowledge"];
export type EntryMemory = components["schemas"]["DevEntryMemory"];
export type EntryProcessing = components["schemas"]["DevEntryProcessing"];
export type EntryTrash = components["schemas"]["DevEntryTrash"];
export type ErrorBody = components["schemas"]["DevErrorBody"];
export type ErrorResponse = components["schemas"]["DevErrorResponse"];
export type ErrorType = components["schemas"]["DevErrorType"];
export type ExplainAdmission = components["schemas"]["DevExplainAdmission"];
export type ExplainBoost = components["schemas"]["DevExplainBoost"];
export type ExplainBranch = components["schemas"]["DevExplainBranch"];
export type ExplainBranchRank = components["schemas"]["DevExplainBranchRank"];
export type ExplainCandidateCount = components["schemas"]["DevExplainCandidateCount"];
export type ExplainOrigin = components["schemas"]["DevExplainOrigin"];
export type ExplainPlan = components["schemas"]["DevExplainPlan"];
export type ExplainPlanCoverage = components["schemas"]["DevExplainPlanCoverage"];
export type ExplainPlanNeed = components["schemas"]["DevExplainPlanNeed"];
export type ExplainRank = components["schemas"]["DevExplainRank"];
export type ExplainRerank = components["schemas"]["DevExplainRerank"];
export type ExplainRerankSummary = components["schemas"]["DevExplainRerankSummary"];
export type ExplainSummary = components["schemas"]["DevExplainSummary"];
export type ExplainTextOffset = components["schemas"]["DevExplainTextOffset"];
export type ExtractionAttribute = components["schemas"]["DevExtractionAttribute"];
export type ExtractionAttributeType = components["schemas"]["DevExtractionAttributeType"];
export type ExtractionSettings = components["schemas"]["DevExtractionSettings"];
export type ExtractionSettingsUpdate = components["schemas"]["DevExtractionSettingsUpdate"];
export type ExtractionType = components["schemas"]["DevExtractionType"];
export type FieldError = components["schemas"]["DevFieldError"];
export type FileAttributes = components["schemas"]["DevFileAttributes"];
export type FileBatchDelete = components["schemas"]["DevFileBatchDelete"];
export type FileBatchItem = components["schemas"]["DevFileBatchItem"];
export type FileBatchPut = components["schemas"]["DevFileBatchPut"];
export type FileBatchRequest = components["schemas"]["DevFileBatchRequest"];
export type FileBatchResponse = components["schemas"]["DevFileBatchResponse"];
export type FileBatchResult = components["schemas"]["DevFileBatchResult"];
export type FileCard = components["schemas"]["DevFileCard"];
export type FileCardColumnType = components["schemas"]["DevFileCardColumnType"];
export type FileCardFact = components["schemas"]["DevFileCardFact"];
export type FileCardHeading = components["schemas"]["DevFileCardHeading"];
export type FileCardRelated = components["schemas"]["DevFileCardRelated"];
export type FileCardRelation = components["schemas"]["DevFileCardRelation"];
export type FileCardState = components["schemas"]["DevFileCardState"];
export type FileCardTable = components["schemas"]["DevFileCardTable"];
export type FileDeleteHeaders = components["schemas"]["DevFileDeleteHeaders"];
export type FileDeletion = components["schemas"]["DevFileDeletion"];
export type FileEdit = components["schemas"]["DevFileEdit"];
export type FilePatchHeaders = components["schemas"]["DevFilePatchHeaders"];
export type FilePatchRequest = components["schemas"]["DevFilePatchRequest"];
export type FileReadHeaders = components["schemas"]["DevFileReadHeaders"];
export type FileView = components["schemas"]["DevFileView"];
export type FileWrite = components["schemas"]["DevFileWrite"];
export type FilterCondition = components["schemas"]["DevFilterCondition"];
export type FilterRangeBound = components["schemas"]["DevFilterRangeBound"];
export type ForgetRequest = components["schemas"]["DevForgetRequest"];
export type ForgetRequestUndoReceipt = components["schemas"]["DevForgetRequestUndoReceipt"];
export type ForgottenBy = components["schemas"]["DevForgottenBy"];
export type ForgottenMemory = components["schemas"]["DevForgottenMemory"];
export type ForgottenSource = components["schemas"]["DevForgottenSource"];
export type HitExplain = components["schemas"]["DevHitExplain"];
export type Id = components["schemas"]["DevId"];
export type IdempotencyKey = components["schemas"]["DevIdempotencyKey"];
export type IfMatchRequestHeaders = components["schemas"]["DevIfMatchRequestHeaders"];
export type ImportConflict = components["schemas"]["DevImportConflict"];
export type ImportFailure = components["schemas"]["DevImportFailure"];
export type IngestAttachment = components["schemas"]["DevIngestAttachment"];
export type IngestConversation = components["schemas"]["DevIngestConversation"];
export type IngestReceipt = components["schemas"]["DevIngestReceipt"];
export type IngestRequest = components["schemas"]["DevIngestRequest"];
export type IngestSkippedAttachment = components["schemas"]["DevIngestSkippedAttachment"];
export type IngestText = components["schemas"]["DevIngestText"];
export type IngestUrl = components["schemas"]["DevIngestUrl"];
export type IssuedApiKey = components["schemas"]["DevIssuedApiKey"];
export type IssuedManagementKey = components["schemas"]["DevIssuedManagementKey"];
export type Job = components["schemas"]["DevJob"];
export type JobAcceptedHeaders = components["schemas"]["DevJobAcceptedHeaders"];
export type JobFailure = components["schemas"]["DevJobFailure"];
export type JobKind = components["schemas"]["DevJobKind"];
export type JobLocationHeader = components["schemas"]["DevJobLocationHeader"];
export type JobProgress = components["schemas"]["DevJobProgress"];
export type JobReceipt = components["schemas"]["DevJobReceipt"];
export type JobStatus = components["schemas"]["DevJobStatus"];
export type KeyTokenControl = components["schemas"]["DevKeyTokenControl"];
export type KeyTokenLimit = components["schemas"]["DevKeyTokenLimit"];
export type KeyTokenUsage = components["schemas"]["DevKeyTokenUsage"];
export type KnowledgeAggregateConditionDate = components["schemas"]["DevKnowledgeAggregateConditionDate"];
export type KnowledgeAggregateConditionFilter = components["schemas"]["DevKnowledgeAggregateConditionFilter"];
export type KnowledgeAggregateConditions = components["schemas"]["DevKnowledgeAggregateConditions"];
export type KnowledgeAggregateDate = components["schemas"]["DevKnowledgeAggregateDate"];
export type KnowledgeAggregateFilter = components["schemas"]["DevKnowledgeAggregateFilter"];
export type KnowledgeAggregateGroup = components["schemas"]["DevKnowledgeAggregateGroup"];
export type KnowledgeAggregateRequest = components["schemas"]["DevKnowledgeAggregateRequest"];
export type KnowledgeAggregateResult = components["schemas"]["DevKnowledgeAggregateResult"];
export type KnowledgeAttention = components["schemas"]["DevKnowledgeAttention"];
export type KnowledgeAttentionCounts = components["schemas"]["DevKnowledgeAttentionCounts"];
export type KnowledgeAttentionDetail = components["schemas"]["DevKnowledgeAttentionDetail"];
export type KnowledgeAttentionKind = components["schemas"]["DevKnowledgeAttentionKind"];
export type KnowledgeAttentionLinks = components["schemas"]["DevKnowledgeAttentionLinks"];
export type KnowledgeColumnType = components["schemas"]["DevKnowledgeColumnType"];
export type KnowledgeCoverage = components["schemas"]["DevKnowledgeCoverage"];
export type KnowledgeDates = components["schemas"]["DevKnowledgeDates"];
export type KnowledgeEntity = components["schemas"]["DevKnowledgeEntity"];
export type KnowledgeEntityDetail = components["schemas"]["DevKnowledgeEntityDetail"];
export type KnowledgeEntityFact = components["schemas"]["DevKnowledgeEntityFact"];
export type KnowledgeEntityPage = components["schemas"]["DevKnowledgeEntityPage"];
export type KnowledgeEntitySource = components["schemas"]["DevKnowledgeEntitySource"];
export type KnowledgeEvidence = components["schemas"]["DevKnowledgeEvidence"];
export type KnowledgeFact = components["schemas"]["DevKnowledgeFact"];
export type KnowledgeFactCount = components["schemas"]["DevKnowledgeFactCount"];
export type KnowledgeFactDetail = components["schemas"]["DevKnowledgeFactDetail"];
export type KnowledgeFactSources = components["schemas"]["DevKnowledgeFactSources"];
export type KnowledgeFolder = components["schemas"]["DevKnowledgeFolder"];
export type KnowledgeItem = components["schemas"]["DevKnowledgeItem"];
export type KnowledgeItemDetail = components["schemas"]["DevKnowledgeItemDetail"];
export type KnowledgeItemPage = components["schemas"]["DevKnowledgeItemPage"];
export type KnowledgeMap = components["schemas"]["DevKnowledgeMap"];
export type KnowledgePassage = components["schemas"]["DevKnowledgePassage"];
export type KnowledgeRelatedSource = components["schemas"]["DevKnowledgeRelatedSource"];
export type KnowledgeSourceKind = components["schemas"]["DevKnowledgeSourceKind"];
export type KnowledgeSources = components["schemas"]["DevKnowledgeSources"];
export type KnowledgeState = components["schemas"]["DevKnowledgeState"];
export type KnowledgeTable = components["schemas"]["DevKnowledgeTable"];
export type KnowledgeTableDetail = components["schemas"]["DevKnowledgeTableDetail"];
export type KnowledgeTables = components["schemas"]["DevKnowledgeTables"];
export type KnowledgeTopic = components["schemas"]["DevKnowledgeTopic"];
export type KnowledgeTopicLabelSource = components["schemas"]["DevKnowledgeTopicLabelSource"];
export type KnowledgeTopics = components["schemas"]["DevKnowledgeTopics"];
export type LeanMcpToolName = components["schemas"]["DevLeanMcpToolName"];
export type LedgerEntry = components["schemas"]["DevLedgerEntry"];
export type LedgerPage = components["schemas"]["DevLedgerPage"];
export type Limit = components["schemas"]["DevLimit"];
export type Limits = components["schemas"]["DevLimits"];
export type Lineage = components["schemas"]["DevLineage"];
export type LineageOrigin = components["schemas"]["DevLineageOrigin"];
export type LineageOriginKind = components["schemas"]["DevLineageOriginKind"];
export type LineageRef = components["schemas"]["DevLineageRef"];
export type LineageVersion = components["schemas"]["DevLineageVersion"];
export type ManageMcpToolName = components["schemas"]["DevManageMcpToolName"];
export type ManagementKey = components["schemas"]["DevManagementKey"];
export type ManagementKeyList = components["schemas"]["DevManagementKeyList"];
export type McpHandshake = components["schemas"]["DevMcpHandshake"];
export type McpRequest = components["schemas"]["DevMcpRequest"];
export type McpResponse = components["schemas"]["DevMcpResponse"];
export type McpTool = components["schemas"]["DevMcpTool"];
export type McpToolName = components["schemas"]["DevMcpToolName"];
export type Memory = components["schemas"]["DevMemory"];
export type MemoryChange = components["schemas"]["DevMemoryChange"];
export type MemoryD4Mode = components["schemas"]["DevMemoryD4Mode"];
export type MemoryDormancy = components["schemas"]["DevMemoryDormancy"];
export type MemoryDormancyMode = components["schemas"]["DevMemoryDormancyMode"];
export type MemoryDormancyReason = components["schemas"]["DevMemoryDormancyReason"];
export type MemoryDreamingMode = components["schemas"]["DevMemoryDreamingMode"];
export type MemoryForTask = components["schemas"]["DevMemoryForTask"];
export type MemoryForgetReceipt = components["schemas"]["DevMemoryForgetReceipt"];
export type MemoryGraph = components["schemas"]["DevMemoryGraph"];
export type MemoryGraphEdge = components["schemas"]["DevMemoryGraphEdge"];
export type MemoryGraphRequest = components["schemas"]["DevMemoryGraphRequest"];
export type MemoryGraphStart = components["schemas"]["DevMemoryGraphStart"];
export type MemoryLayer = components["schemas"]["DevMemoryLayer"];
export type MemoryPage = components["schemas"]["DevMemoryPage"];
export type MemoryProcessing = components["schemas"]["DevMemoryProcessing"];
export type MemoryProcessingReason = components["schemas"]["DevMemoryProcessingReason"];
export type MemoryProposal = components["schemas"]["DevMemoryProposal"];
export type MemoryProposalEvidence = components["schemas"]["DevMemoryProposalEvidence"];
export type MemoryProposalKind = components["schemas"]["DevMemoryProposalKind"];
export type MemoryProposalPlan = components["schemas"]["DevMemoryProposalPlan"];
export type MemoryProposalStatus = components["schemas"]["DevMemoryProposalStatus"];
export type MemoryProposalTime = components["schemas"]["DevMemoryProposalTime"];
export type MemoryProvenance = components["schemas"]["DevMemoryProvenance"];
export type MemoryProvenanceSource = components["schemas"]["DevMemoryProvenanceSource"];
export type MemoryRelation = components["schemas"]["DevMemoryRelation"];
export type MemoryRelationDirection = components["schemas"]["DevMemoryRelationDirection"];
export type MemoryRelationEvidence = components["schemas"]["DevMemoryRelationEvidence"];
export type MemoryRelationOrigin = components["schemas"]["DevMemoryRelationOrigin"];
export type MemoryRestoreReceipt = components["schemas"]["DevMemoryRestoreReceipt"];
export type MemoryScope = components["schemas"]["DevMemoryScope"];
export type MemorySection = components["schemas"]["DevMemorySection"];
export type MemorySettings = components["schemas"]["DevMemorySettings"];
export type MemorySource = components["schemas"]["DevMemorySource"];
export type MemorySourceRef = components["schemas"]["DevMemorySourceRef"];
export type MemoryStatus = components["schemas"]["DevMemoryStatus"];
export type MemoryUndoReceipt = components["schemas"]["DevMemoryUndoReceipt"];
export type MemoryView = components["schemas"]["DevMemoryView"];
export type MergeConflict = components["schemas"]["DevMergeConflict"];
export type MergeConflictPolicy = components["schemas"]["DevMergeConflictPolicy"];
export type MergeProposed = components["schemas"]["DevMergeProposed"];
export type MergeRequest = components["schemas"]["DevMergeRequest"];
export type MergeResult = components["schemas"]["DevMergeResult"];
export type MergeSkipReason = components["schemas"]["DevMergeSkipReason"];
export type MergeSkipped = components["schemas"]["DevMergeSkipped"];
export type MergedOp = components["schemas"]["DevMergedOp"];
export type MergedPath = components["schemas"]["DevMergedPath"];
export type Metadata = components["schemas"]["DevMetadata"];
export type MetadataAnyOf = components["schemas"]["DevMetadataAnyOf"];
export type MetadataScope = components["schemas"]["DevMetadataScope"];
export type MetadataValue = components["schemas"]["DevMetadataValue"];
export type ModelRate = components["schemas"]["DevModelRate"];
export type NarrowApiKeyRequest = components["schemas"]["DevNarrowApiKeyRequest"];
export type OwnedSpace = components["schemas"]["DevOwnedSpace"];
export type ParsedSummary = components["schemas"]["DevParsedSummary"];
export type Path = components["schemas"]["DevPath"];
export type PendingProcessing = components["schemas"]["DevPendingProcessing"];
export type Plan = components["schemas"]["DevPlan"];
export type PreferenceAppliedHeader = components["schemas"]["DevPreferenceAppliedHeader"];
export type PriceSheet = components["schemas"]["DevPriceSheet"];
export type Principal = components["schemas"]["DevPrincipal"];
export type PrincipalDetail = components["schemas"]["DevPrincipalDetail"];
export type PrincipalKind = components["schemas"]["DevPrincipalKind"];
export type ProcessingFailure = components["schemas"]["DevProcessingFailure"];
export type ProcessingProgress = components["schemas"]["DevProcessingProgress"];
export type ProcessingQueue = components["schemas"]["DevProcessingQueue"];
export type ProcessingStage = components["schemas"]["DevProcessingStage"];
export type Profile = components["schemas"]["DevProfile"];
export type ProfileItem = components["schemas"]["DevProfileItem"];
export type ProfileReplacedValue = components["schemas"]["DevProfileReplacedValue"];
export type ProfileSection = components["schemas"]["DevProfileSection"];
export type ProfileSectionName = components["schemas"]["DevProfileSectionName"];
export type Proposal = components["schemas"]["DevProposal"];
export type ProposalLocationHeader = components["schemas"]["DevProposalLocationHeader"];
export type ProposalReceipt = components["schemas"]["DevProposalReceipt"];
export type ProposalStatus = components["schemas"]["DevProposalStatus"];
export type PublicPriceSheet = components["schemas"]["DevPublicPriceSheet"];
export type PurgeTrashReceipt = components["schemas"]["DevPurgeTrashReceipt"];
export type PurgeTrashRequest = components["schemas"]["DevPurgeTrashRequest"];
export type PurgedEntry = components["schemas"]["DevPurgedEntry"];
export type QueueEstimate = components["schemas"]["DevQueueEstimate"];
export type RateLimitHeaders = components["schemas"]["DevRateLimitHeaders"];
export type RelatedMemories = components["schemas"]["DevRelatedMemories"];
export type RelatedMemory = components["schemas"]["DevRelatedMemory"];
export type Remediation = components["schemas"]["DevRemediation"];
export type RemovedPrincipal = components["schemas"]["DevRemovedPrincipal"];
export type ReplacedMemory = components["schemas"]["DevReplacedMemory"];
export type ReplacedVersion = components["schemas"]["DevReplacedVersion"];
export type ReplacingMemory = components["schemas"]["DevReplacingMemory"];
export type RequestCharge = components["schemas"]["DevRequestCharge"];
export type RequestClient = components["schemas"]["DevRequestClient"];
export type RequestLog = components["schemas"]["DevRequestLog"];
export type RequestLogPage = components["schemas"]["DevRequestLogPage"];
export type RequestUsage = components["schemas"]["DevRequestUsage"];
export type RetrievalAsOf = components["schemas"]["DevRetrievalAsOf"];
export type RetrievalClock = components["schemas"]["DevRetrievalClock"];
export type RetrievalExplainFlag = components["schemas"]["DevRetrievalExplainFlag"];
export type RetrievalFilter = components["schemas"]["DevRetrievalFilter"];
export type RetrievalKnobs = components["schemas"]["DevRetrievalKnobs"];
export type RetrievalTrace = components["schemas"]["DevRetrievalTrace"];
export type RevealedApiKey = components["schemas"]["DevRevealedApiKey"];
export type RevertRequest = components["schemas"]["DevRevertRequest"];
export type ReviewMemoryRequest = components["schemas"]["DevReviewMemoryRequest"];
export type RevokedManagementKey = components["schemas"]["DevRevokedManagementKey"];
export type RollbackRequest = components["schemas"]["DevRollbackRequest"];
export type RotatedWebhookSecret = components["schemas"]["DevRotatedWebhookSecret"];
export type RoutedMemory = components["schemas"]["DevRoutedMemory"];
export type SearchHit = components["schemas"]["DevSearchHit"];
export type SearchHitField = components["schemas"]["DevSearchHitField"];
export type SearchMemory = components["schemas"]["DevSearchMemory"];
export type SearchRequest = components["schemas"]["DevSearchRequest"];
export type SearchResponse = components["schemas"]["DevSearchResponse"];
export type SetSpaceMemberRequest = components["schemas"]["DevSetSpaceMemberRequest"];
export type SimilarMemory = components["schemas"]["DevSimilarMemory"];
export type Snapshot = components["schemas"]["DevSnapshot"];
export type SnapshotRef = components["schemas"]["DevSnapshotRef"];
export type SourceDossier = components["schemas"]["DevSourceDossier"];
export type SourceType = components["schemas"]["DevSourceType"];
export type Space = components["schemas"]["DevSpace"];
export type SpaceAccessRole = components["schemas"]["DevSpaceAccessRole"];
export type SpaceActivity = components["schemas"]["DevSpaceActivity"];
export type SpaceCandidate = components["schemas"]["DevSpaceCandidate"];
export type SpaceDeletion = components["schemas"]["DevSpaceDeletion"];
export type SpaceMember = components["schemas"]["DevSpaceMember"];
export type SpaceMemoryProgress = components["schemas"]["DevSpaceMemoryProgress"];
export type SpaceProcessing = components["schemas"]["DevSpaceProcessing"];
export type SpaceProcessingCounts = components["schemas"]["DevSpaceProcessingCounts"];
export type SpaceProcessingStages = components["schemas"]["DevSpaceProcessingStages"];
export type SpaceReembedding = components["schemas"]["DevSpaceReembedding"];
export type SpaceRef = components["schemas"]["DevSpaceRef"];
export type SpaceRole = components["schemas"]["DevSpaceRole"];
export type SpaceTransfer = components["schemas"]["DevSpaceTransfer"];
export type SpaceUsageFigure = components["schemas"]["DevSpaceUsageFigure"];
export type StartDreamRequest = components["schemas"]["DevStartDreamRequest"];
export type SubscriptionPlan = components["schemas"]["DevSubscriptionPlan"];
export type TableContent = components["schemas"]["DevTableContent"];
export type TaskKind = components["schemas"]["DevTaskKind"];
export type TaskOutcome = components["schemas"]["DevTaskOutcome"];
export type TaskRecord = components["schemas"]["DevTaskRecord"];
export type TaskTrace = components["schemas"]["DevTaskTrace"];
export type TaskTraceRequest = components["schemas"]["DevTaskTraceRequest"];
export type TokenPack = components["schemas"]["DevTokenPack"];
export type TokenUsageCategory = components["schemas"]["DevTokenUsageCategory"];
export type TokenUsagePage = components["schemas"]["DevTokenUsagePage"];
export type TokenUsageRow = components["schemas"]["DevTokenUsageRow"];
export type TraceCall = components["schemas"]["DevTraceCall"];
export type TraceCallKind = components["schemas"]["DevTraceCallKind"];
export type TraceCandidates = components["schemas"]["DevTraceCandidates"];
export type TraceCitation = components["schemas"]["DevTraceCitation"];
export type TraceOutcome = components["schemas"]["DevTraceOutcome"];
export type TraceSource = components["schemas"]["DevTraceSource"];
export type TraceStage = components["schemas"]["DevTraceStage"];
export type TraceSummary = components["schemas"]["DevTraceSummary"];
export type TraceVerify = components["schemas"]["DevTraceVerify"];
export type TransferSpaceRequest = components["schemas"]["DevTransferSpaceRequest"];
export type TreeAsOf = components["schemas"]["DevTreeAsOf"];
export type TreeChmod = components["schemas"]["DevTreeChmod"];
export type TreeCopied = components["schemas"]["DevTreeCopied"];
export type TreeCopy = components["schemas"]["DevTreeCopy"];
export type TreeDelete = components["schemas"]["DevTreeDelete"];
export type TreeJobResult = components["schemas"]["DevTreeJobResult"];
export type TreeMkdir = components["schemas"]["DevTreeMkdir"];
export type TreeMove = components["schemas"]["DevTreeMove"];
export type TreeNode = components["schemas"]["DevTreeNode"];
export type TreeNodeKind = components["schemas"]["DevTreeNodeKind"];
export type TreeOperation = components["schemas"]["DevTreeOperation"];
export type TreeOperationsRequest = components["schemas"]["DevTreeOperationsRequest"];
export type TreeOperationsResponse = components["schemas"]["DevTreeOperationsResponse"];
export type TreePage = components["schemas"]["DevTreePage"];
export type TreeRestore = components["schemas"]["DevTreeRestore"];
export type TreeSymlink = components["schemas"]["DevTreeSymlink"];
export type UpdateApiKeyRequest = components["schemas"]["DevUpdateApiKeyRequest"];
export type UpdateBranchRequest = components["schemas"]["DevUpdateBranchRequest"];
export type UpdateEntryRequest = components["schemas"]["DevUpdateEntryRequest"];
export type UpdateMemoryRequest = components["schemas"]["DevUpdateMemoryRequest"];
export type UpdateMemorySettingsRequest = components["schemas"]["DevUpdateMemorySettingsRequest"];
export type UpdatePrincipalRequest = components["schemas"]["DevUpdatePrincipalRequest"];
export type UpdateSpaceRequest = components["schemas"]["DevUpdateSpaceRequest"];
export type UpdateVersionMessageRequest = components["schemas"]["DevUpdateVersionMessageRequest"];
export type UpdateWebhookRequest = components["schemas"]["DevUpdateWebhookRequest"];
export type Upload = components["schemas"]["DevUpload"];
export type UploadPartHeaders = components["schemas"]["DevUploadPartHeaders"];
export type UploadPartTarget = components["schemas"]["DevUploadPartTarget"];
export type UploadParts = components["schemas"]["DevUploadParts"];
export type UploadPartsRequest = components["schemas"]["DevUploadPartsRequest"];
export type UsageFigure = components["schemas"]["DevUsageFigure"];
export type UsageHistoryGroup = components["schemas"]["DevUsageHistoryGroup"];
export type UsageHistoryPage = components["schemas"]["DevUsageHistoryPage"];
export type UsageHistoryRow = components["schemas"]["DevUsageHistoryRow"];
export type UsagePage = components["schemas"]["DevUsagePage"];
export type Version = components["schemas"]["DevVersion"];
export type VersionDiff = components["schemas"]["DevVersionDiff"];
export type VersionEdit = components["schemas"]["DevVersionEdit"];
export type VersionEditKind = components["schemas"]["DevVersionEditKind"];
export type VersionKind = components["schemas"]["DevVersionKind"];
export type VersionProposal = components["schemas"]["DevVersionProposal"];
export type VersionStatus = components["schemas"]["DevVersionStatus"];
export type VersionWriter = components["schemas"]["DevVersionWriter"];
export type VersionWrittenBy = components["schemas"]["DevVersionWrittenBy"];
export type Webhook = components["schemas"]["DevWebhook"];
export type WebhookDelivery = components["schemas"]["DevWebhookDelivery"];
export type WebhookDisabledReason = components["schemas"]["DevWebhookDisabledReason"];
export type WebhookErrorCode = components["schemas"]["DevWebhookErrorCode"];
export type WebhookOutcome = components["schemas"]["DevWebhookOutcome"];
export type WebhookPayload = components["schemas"]["DevWebhookPayload"];
export type WebhookStatus = components["schemas"]["DevWebhookStatus"];
export type Whoami = components["schemas"]["DevWhoami"];
export type WhoamiKey = components["schemas"]["DevWhoamiKey"];
export type WriteEnrichments = components["schemas"]["DevWriteEnrichments"];
export type WriteMode = components["schemas"]["DevWriteMode"];
export type WriteState = components["schemas"]["DevWriteState"];
export type WriteStatus = components["schemas"]["DevWriteStatus"];
export type WriteStatusNotFound = components["schemas"]["DevWriteStatusNotFound"];
export type WriteStatusResult = components["schemas"]["DevWriteStatusResult"];
export type WrittenEtagHeader = components["schemas"]["DevWrittenEtagHeader"];

/** One request per operation of the specification. The resources call these; use `mb.raw` to go around them. */
export class DeveloperOperations {
  constructor(private readonly send: SendOperation) {}

  /**
   * Issue an API key. Only a `tenant_admin` can issue keys; an Agent cannot issue its own. An account holds at most `tenant_api_keys` live keys (`GET /v2/limits`); one more returns 409 `tenant_limit_reached`. With prepaid tokens on, a key with a token limit cannot issue keys (403 `key_token_limited`). In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs no capability.
   * `POST /v2/api-keys`
   */
  apiKeysCreate(input: { headers?: NonNullable<Ops["ApiKeys_create"]["parameters"]["header"]>; body: NonNullable<Ops["ApiKeys_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["ApiKeys_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_create, input, options) as Promise<Ops["ApiKeys_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Keys of this tenant, without their secrets, ordered by id. Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
   * `GET /v2/api-keys`
   */
  apiKeysList(input: { query?: NonNullable<Ops["ApiKeys_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["ApiKeys_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["ApiKeys_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_list, input, options) as Promise<Ops["ApiKeys_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Take access away from a live key without replacing it: fewer capabilities, fewer Spaces, an earlier expiry. It also
   * takes a new name. Send at least one. The token stays the same and the next request made with it has the smaller access.
   *
   * A key is only ever narrowed. A capability the key does not have, a Space outside its list, or a later expiry
   * returns 409 `api_key_only_narrows`: issue a new key instead. A revoked or expired key returns 409
   * `api_key_not_live`. The callers are those who may revoke the key, a management key included. The change is written
   * to the audit log with the values before and after. Needs no capability.
   * `PATCH /v2/api-keys/{key_id}`
   */
  apiKeysNarrow(input: { pathParams: NonNullable<Ops["ApiKeys_narrow"]["parameters"]["path"]>; headers?: NonNullable<Ops["ApiKeys_narrow"]["parameters"]["header"]>; body: NonNullable<Ops["ApiKeys_narrow"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["ApiKeys_narrow"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_narrow, input, options) as Promise<Ops["ApiKeys_narrow"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one key's record, without its secret; the token is returned when the key is issued or rotated, and by `POST /v2/api-keys/{key_id}/reveal` while `revealable` is true. Requires `tenant_admin` and a key without Space restrictions. An id this tenant does not have returns 404 `not_found`. Needs no capability.
   * `GET /v2/api-keys/{key_id}`
   */
  apiKeysRead(input: { pathParams: NonNullable<Ops["ApiKeys_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["ApiKeys_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ApiKeys_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_read, input, options) as Promise<Ops["ApiKeys_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return a live key's token again, so the same key can be added to another client. Needs a person: a console session or an OIDC sign-in. A request made with an API key is refused (403 `forbidden`), except, on a deployment with neither console sign-in nor OIDC, the root key issued by the operator's bootstrap or recovery command; keys issued through the API, such as agents' keys, never can. An MCP connection or a delegated token cannot call it either. The caller also needs the authority to rotate the key: the `tenant_admin` role and, in an account with a team, the same ownership rules as rotation; a calling key must have no Space restrictions and capabilities that include the shown key's, and a restricted calling key may only show keys of its own principal. The key must have `revealable: true`: a key issued with `revealable: false`, or before the deployment kept keys for showing again, returns 409 `key_not_revealable`; a revoked or expired key returns 409 `api_key_not_live`; the key of an MCP connection returns 409 `managed_key`; a deployment that keeps no keys for showing again returns 503 `key_reveal_unavailable`. A deployment may require a recent sign-in (403 `recent_sign_in_required`). At most 10 reveals per hour by one principal and 30 per hour in one account (429 `key_reveal_limit_reached` with `Retry-After`). Every reveal is written to the audit log as `api_key.reveal`. The response is never cached. Needs the `tenant_admin` role and no capability.
   * `POST /v2/api-keys/{key_id}/reveal`
   */
  apiKeysReveal(input: { pathParams: NonNullable<Ops["ApiKeys_reveal"]["parameters"]["path"]>; headers?: NonNullable<Ops["ApiKeys_reveal"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ApiKeys_reveal"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_reveal, input, options) as Promise<Ops["ApiKeys_reveal"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Revoke a key. Subsequent requests made with it return 401. Revoking an already revoked key returns it unchanged. A `tenant_admin` key can always revoke itself, even if it has Space restrictions. In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
   * `DELETE /v2/api-keys/{key_id}`
   */
  apiKeysRevoke(input: { pathParams: NonNullable<Ops["ApiKeys_revoke"]["parameters"]["path"]>; headers?: NonNullable<Ops["ApiKeys_revoke"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ApiKeys_revoke"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_revoke, input, options) as Promise<Ops["ApiKeys_revoke"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Issue a replacement with the same principal, name, Spaces, metadata scope, and expiry, and revoke the old key in one transaction; capabilities the principal has lost since are left out. Rotating a revoked or expired key returns 409 `api_key_not_live`. A key cannot rotate itself (409 `self_rotation_not_allowed`): a lost response would leave nothing to authenticate with. Instead, issue a new key with `POST /v2/api-keys`, switch to it, and then revoke the old one. With prepaid tokens on, the new key keeps the old key's token limit and continues its usage, and a key with a token limit cannot rotate keys (403 `key_token_limited`). In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
   * `POST /v2/api-keys/{key_id}/rotate`
   */
  apiKeysRotate(input: { pathParams: NonNullable<Ops["ApiKeys_rotate"]["parameters"]["path"]>; headers?: NonNullable<Ops["ApiKeys_rotate"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ApiKeys_rotate"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ApiKeys_rotate, input, options) as Promise<Ops["ApiKeys_rotate"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Governance and access events, newest first, kept for 365 days. Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
   * `GET /v2/audit/events`
   */
  auditEvents(input: { query?: NonNullable<Ops["Audit_events"]["parameters"]["query"]>; headers?: NonNullable<Ops["Audit_events"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Audit_events"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Audit_events, input, options) as Promise<Ops["Audit_events"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The account's token balance, debt, rate tier and price sheet. Requires `tenant_admin`, `knowledge:manage` and a
   * key without Space or metadata restrictions (in the console: the team's owner or an admin); anything else is 403.
   * Only on deployments that sell prepaid tokens; elsewhere 404.
   * `GET /v2/billing/balance`
   */
  billingBalance(input: { headers?: NonNullable<Ops["Billing_balance"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Billing_balance"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Billing_balance, input, options) as Promise<Ops["Billing_balance"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The payment provider's credit note for one of the account's refunds, as a PDF download (`receipt_url` of a
   * `refund` ledger entry links it). Same access and errors as the invoice; 404 `not_found` for a refund that is not
   * on this account's ledger. Only on deployments that sell prepaid tokens; elsewhere 404.
   * `GET /v2/billing/refunds/{refund_id}/credit-note`
   */
  billingCreditNote(input: { pathParams: NonNullable<Ops["Billing_creditNote"]["parameters"]["path"]>; headers?: NonNullable<Ops["Billing_creditNote"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Billing_creditNote, input, options) as Promise<RawResponse>;
  }

  /**
   * The payment provider's invoice for one of the account's payments, as a PDF download (`receipt_url` of a paid
   * purchase links it). The provider is the Merchant of Record: it issues the invoice and also emails it to the buyer.
   * Same access as the balance. 404 `not_found` for a payment that is not this account's paid purchase (whoever's it
   * is), 404 `receipt_not_available` when the provider has no invoice for it yet, 503 `payment_provider_unavailable`
   * when the provider cannot be reached or does not return a PDF. Only on deployments that sell prepaid tokens;
   * elsewhere 404.
   * `GET /v2/billing/payments/{payment_id}/invoice`
   */
  billingInvoice(input: { pathParams: NonNullable<Ops["Billing_invoice"]["parameters"]["path"]>; headers?: NonNullable<Ops["Billing_invoice"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Billing_invoice, input, options) as Promise<RawResponse>;
  }

  /**
   * Every change of the balance, newest first. Same access as the balance. Only on deployments that sell prepaid
   * tokens; elsewhere 404.
   * `GET /v2/billing/ledger`
   */
  billingLedger(input: { query?: NonNullable<Ops["Billing_ledger"]["parameters"]["query"]>; headers?: NonNullable<Ops["Billing_ledger"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Billing_ledger"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Billing_ledger, input, options) as Promise<Ops["Billing_ledger"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Abandon a branch. It stays readable for 7 days, then is reclaimed. Abandoning it again returns 200 with the branch; a merged branch returns 409 `branch_not_active`. Needs `knowledge:write`.
   * `DELETE /v2/spaces/{space_id}/branches/{branch_id}`
   */
  branchesAbandon(input: { pathParams: NonNullable<Ops["Branches_abandon"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_abandon"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Branches_abandon"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_abandon, input, options) as Promise<Ops["Branches_abandon"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Open a branch. Needs write access to the Space and nothing more: `write_mode` applies when you merge, not here.
   * Returns 409 `branch_name_taken` when an active branch already has the name, or 409 `branch_limit_reached` when the
   * Space holds as many active branches as it may. A member with a `read_root` in this Space gets 403
   * `outside_read_root` here and on every branch endpoint. Copying a branch or a checkpoint that holds more than
   * `branch_paths` paths (`GET /v2/limits`) returns 409 `branch_too_large`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/branches`
   */
  branchesCreate(input: { pathParams: NonNullable<Ops["Branches_create"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_create"]["parameters"]["header"]>; body: NonNullable<Ops["Branches_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Branches_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_create, input, options) as Promise<Ops["Branches_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Save the branch's own changes under a name, so `POST .../rollback` can return to them. `git` is an opaque object kept as sent, at most 4 MiB, and a `remote_url` in it must not carry credentials (422). A branch holds at most `branch_checkpoints` checkpoints (`GET /v2/limits`); one more returns 409 `checkpoint_limit_reached`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/branches/{branch_id}/checkpoints`
   */
  branchesCreateCheckpoint(input: { pathParams: NonNullable<Ops["Branches_createCheckpoint"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_createCheckpoint"]["parameters"]["header"]>; body: NonNullable<Ops["Branches_createCheckpoint"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Branches_createCheckpoint"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_createCheckpoint, input, options) as Promise<Ops["Branches_createCheckpoint"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Paths this branch changed, text files with a unified diff. `path` narrows to a file or a directory. Order is stable, not alphabetical. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/branches/{branch_id}/diff`
   */
  branchesDiff(input: { pathParams: NonNullable<Ops["Branches_diff"]["parameters"]["path"]>; query?: NonNullable<Ops["Branches_diff"]["parameters"]["query"]>; headers?: NonNullable<Ops["Branches_diff"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Branches_diff"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_diff, input, options) as Promise<Ops["Branches_diff"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read the object's bytes. Supports `Range` requests. Works on merged and abandoned branches until they are reclaimed. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
   */
  branchesGetObject(input: { pathParams: NonNullable<Ops["Branches_getObject"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_getObject"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Branches_getObject, input, options) as Promise<RawResponse>;
  }

  /**
   * Check whether the branch holds an object without reading its bytes. Returns 200 with `Content-Length` when it does, or returns 404 `object_not_found` when it does not. Works on merged and abandoned branches until they are reclaimed. Needs `knowledge:read`.
   * `HEAD /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
   */
  branchesHeadObject(input: { pathParams: NonNullable<Ops["Branches_headObject"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_headObject"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Branches_headObject, input, options) as Promise<RawResponse>;
  }

  /**
   * Branches of a Space, in every state, ordered by id. For a member limited to a `read_root`, every branch endpoint returns 403 `outside_read_root`. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/branches`
   */
  branchesList(input: { pathParams: NonNullable<Ops["Branches_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Branches_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Branches_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Branches_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_list, input, options) as Promise<Ops["Branches_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Checkpoints of a branch, newest first. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/branches/{branch_id}/checkpoints`
   */
  branchesListCheckpoints(input: { pathParams: NonNullable<Ops["Branches_listCheckpoints"]["parameters"]["path"]>; query?: NonNullable<Ops["Branches_listCheckpoints"]["parameters"]["query"]>; headers?: NonNullable<Ops["Branches_listCheckpoints"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Branches_listCheckpoints"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_listCheckpoints, input, options) as Promise<Ops["Branches_listCheckpoints"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Write the branch into main, all paths or none, each as a new version with `message`. Requires `Idempotency-Key`.
   * Each path counts as one write. Conflicts return 409 `merge_conflict` with `error.conflicts`. A merge over 1000
   * paths returns 409 `merge_too_large`; use `paths`, or send `Prefer: respond-async` to run it as a job of up to
   * 10,000 paths (returns 202 with `job_id`). A job plans every path first and fails with `merge_conflict` and
   * `result.conflicts` without writing anything; then it merges 200 paths at a time, so a conflict that appears midway
   * stops it with the merged paths already gone from the branch: merge again for the rest. A branch has one merge job
   * at a time, and while it is queued or running, any merge of that branch and any write that changes the branch's
   * files (file writes, tree operations, uploads, rollback) returns 409 `merge_in_progress`; renaming the branch,
   * creating checkpoints, and abandoning it still work, and abandoning stops the job. An Agent merging a file it does
   * not own needs `write_mode: direct`, or the request returns 403 `proposal_required`; with
   * `Prefer: handling=proposal` its changes to such files become proposals, listed in `proposed_items`, while deleting
   * one still returns 403 `proposal_required` without writing anything. Symlinks do not reach main and are listed in
   * `skipped`. Mode `755` is kept as the metadata key `mirabase.mode`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/branches/{branch_id}/merge`
   */
  branchesMerge(input: { pathParams: NonNullable<Ops["Branches_merge"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_merge"]["parameters"]["header"]>; body: NonNullable<Ops["Branches_merge"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Branches_merge"]["responses"][200]["content"]["application/json"] | Ops["Branches_merge"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_merge, input, options) as Promise<Ops["Branches_merge"]["responses"][200]["content"]["application/json"] | Ops["Branches_merge"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Store an opaque object, at most 16 MiB. Objects hold Git bundles and overlays: they are not paths, do not appear
   * in `tree` or `changes`, are not merged, parsed, or indexed, and count toward `storage_bytes`. A body that does not
   * hash to `sha256` returns 422 `checksum_mismatch`. Returns 201 with `created: true` for a new object, or 200 with
   * `created: false` if the branch already has it. An inactive branch returns 409 `branch_not_active`. Needs
   * `knowledge:write`.
   * `PUT /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
   */
  branchesPutObject(input: { pathParams: NonNullable<Ops["Branches_putObject"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_putObject"]["parameters"]["header"]>; body: Uint8Array | string; contentType?: string }, options?: RequestOptions): Promise<Ops["Branches_putObject"]["responses"][200]["content"]["application/json"] | Ops["Branches_putObject"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_putObject, input, options) as Promise<Ops["Branches_putObject"]["responses"][200]["content"]["application/json"] | Ops["Branches_putObject"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Read one branch. `main_changed_paths` is the number of paths changed on main since `base_change_seq`. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/branches/{branch_id}`
   */
  branchesRead(input: { pathParams: NonNullable<Ops["Branches_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Branches_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_read, input, options) as Promise<Ops["Branches_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return to a checkpoint of this branch. Later checkpoints stay, so a rollback can be undone. Older `changes` cursors for this branch then return 410 `cursor_expired`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/branches/{branch_id}/rollback`
   */
  branchesRollback(input: { pathParams: NonNullable<Ops["Branches_rollback"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_rollback"]["parameters"]["header"]>; body: NonNullable<Ops["Branches_rollback"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Branches_rollback"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_rollback, input, options) as Promise<Ops["Branches_rollback"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Rename a branch, or renew it by setting `ttl_days`. Send at least one field. Needs `knowledge:write`.
   * `PATCH /v2/spaces/{space_id}/branches/{branch_id}`
   */
  branchesUpdate(input: { pathParams: NonNullable<Ops["Branches_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Branches_update"]["parameters"]["header"]>; body: NonNullable<Ops["Branches_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Branches_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Branches_update, input, options) as Promise<Ops["Branches_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Summarize the change feed of the last `days` days per principal and per Entry. Read it before planning work in a
   * shared Space to see what others are doing and avoid editing the same file. It scans at most the last 1000 changes
   * (`truncated` is `true` when the period held more) and lists at most 50 Entries per principal. It shows only what
   * `changes` would show you: a member with a `read_root` sees only changes under it. Main only. Needs
   * `knowledge:read`.
   * `GET /v2/spaces/{space_id}/activity`
   */
  changesActivity(input: { pathParams: NonNullable<Ops["Changes_activity"]["parameters"]["path"]>; query?: NonNullable<Ops["Changes_activity"]["parameters"]["query"]>; headers?: NonNullable<Ops["Changes_activity"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Changes_activity"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Changes_activity, input, options) as Promise<Ops["Changes_activity"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read the ordered change feed, kept for 90 days. An expired cursor returns 410 `cursor_expired`; use `tree` to resync. With `branch`, the response is `DevBranchChangeFeed` and takes that branch's own cursors from `tree?branch=`. For a member with a `read_root`, only events under it appear: a file moved in is `create`, and a file moved out is `delete` without `path`. A page reads at most `limit` events before filtering, so `data` can be shorter or empty while `has_more` is `true`; with `wait`, a page emptied by filtering keeps waiting. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/changes`
   */
  changesList(input: { pathParams: NonNullable<Ops["Changes_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Changes_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Changes_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Changes_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Changes_list, input, options) as Promise<Ops["Changes_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Machine-readable guide to this API, served without credentials.
   * `GET /llms.txt`
   */
  discoveryLlms(options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.Discovery_llms, {}, options) as Promise<string>;
  }

  /**
   * This OpenAPI document, served without credentials.
   * `GET /v2/openapi.yaml`
   */
  discoveryOpenapi(options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.Discovery_openapi, {}, options) as Promise<string>;
  }

  /**
   * Everything already recorded about one source: who stored each version, its metadata, how it was processed and
   * what came out, its dates (what the text states, never the write time), the sources related to it and the rule
   * that relates them, and how it was used in the last `days`. Nothing is computed by a model; a source you cannot
   * read is never named or counted. Who did what is given for every caller only to callers that may read the request
   * log (a `tenant_admin` key with `knowledge:manage` and no narrowing, or the console session of the Owner or an
   * Admin); others see their own. While a forget request is in effect, dates and the language are read from the text
   * with the sentences it covers masked. A console session may read a dossier by id (not by path); it counts against
   * the plan's read rate and takes a retrieval slot. `branch` is 422 `validation_error`: a branch has no processed
   * content. A key with a
   * `metadata_scope` gets 403 `scoped_key_route_unavailable`. Returns 404 `not_found` if the Entry does not exist or
   * you cannot see it. Only on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/dossier`
   */
  dossiersEntry(input: { pathParams: NonNullable<Ops["Dossiers_entry"]["parameters"]["path"]>; query?: NonNullable<Ops["Dossiers_entry"]["parameters"]["query"]>; headers?: NonNullable<Ops["Dossiers_entry"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Dossiers_entry"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Dossiers_entry, input, options) as Promise<Ops["Dossiers_entry"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * `GET /v2/entries/{entry_id}/dossier` for the file at `path`, resolved as `GET files` resolves it. Main only:
   * `branch` is 422 `validation_error`. A key with a `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on
   * deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/dossier`
   */
  dossiersFile(input: { pathParams: NonNullable<Ops["Dossiers_file"]["parameters"]["path"]>; query: NonNullable<Ops["Dossiers_file"]["parameters"]["query"]>; headers?: NonNullable<Ops["Dossiers_file"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Dossiers_file"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Dossiers_file, input, options) as Promise<Ops["Dossiers_file"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return the File Card of this Entry: what it holds, without reading it. The summary, the outline with anchors usable as a text `offset`, up to 20 memories distilled from it (`GET /v2/memories?entry_id=`), column names and types of a table, and copies, supersession and derivation that already exist. Nothing is generated on read; `state` says which parts are still being produced. Returns 404 `not_found` if the Entry does not exist or you cannot see it. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/card`
   */
  entriesCard(input: { pathParams: NonNullable<Ops["Entries_card"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_card"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_card"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_card, input, options) as Promise<Ops["Entries_card"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The same views as `GET files`, by id: `view=raw` (default) returns bytes, `meta` returns the Entry, and the rest return a content view. An Entry ingested from a URL has no raw bytes: `view=raw` returns 422 `view_not_available`; read `view=text` instead. With `view=raw`, `Range`, `If-Range`, and `If-None-Match` work as on `GET files`. With `as_of`, the version the Entry had at that moment is read (the newest one written by then; a proposal or a discarded edit never counts), for any moment however old, and the response carries `Mirabase-As-Of`; a moment before the Entry existed returns 404, and `view=meta` returns 422 `view_not_available`. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/content`
   */
  entriesContent(input: { pathParams: NonNullable<Ops["Entries_content"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_content"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_content"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Entries_content, input, options) as Promise<RawResponse>;
  }

  /**
   * A signed URL for the original bytes of `version` (default: the latest), valid for `expires_in` seconds (60 to 300, default 60). A signed URL cannot be revoked: one issued before the key is revoked or the member removed keeps working until it expires, so ask for no more time than you need. Same checks as `view=raw`; an Entry ingested from a URL returns 422 `view_not_available`. The access is audited before the URL is signed. An original kept on the server instead of in object storage, and a conversation in which a forget request hides something, return 409 `content_url_unavailable`; read `view=raw` instead. 503 `original_unavailable` means the URL could not be signed right now: retry later. With `as_of`, the URL is for the version the Entry had at that moment. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/content-url`
   */
  entriesContentUrl(input: { pathParams: NonNullable<Ops["Entries_contentUrl"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_contentUrl"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_contentUrl"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_contentUrl"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_contentUrl, input, options) as Promise<Ops["Entries_contentUrl"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Move an Entry to the trash. Requires `knowledge:write` and at least the `editor` role, the same as `DELETE files`; if the Entry is a file, its path moves to the trash with it. `restore` brings it back. A second delete returns 404 `not_found`.
   * `DELETE /v2/entries/{entry_id}`
   */
  entriesDelete(input: { pathParams: NonNullable<Ops["Entries_delete"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_delete"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_delete"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_delete, input, options) as Promise<Ops["Entries_delete"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Compare two versions of this Entry. `to` defaults to the latest. Returns 404 `not_found` if the version does not exist or you cannot see it. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/diff`
   */
  entriesDiff(input: { pathParams: NonNullable<Ops["Entries_diff"]["parameters"]["path"]>; query: NonNullable<Ops["Entries_diff"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_diff"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_diff"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_diff, input, options) as Promise<Ops["Entries_diff"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return where this Entry came from (created, copied, or merged from a branch) and how each version was created, newest first. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/lineage`
   */
  entriesLineage(input: { pathParams: NonNullable<Ops["Entries_lineage"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_lineage"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_lineage"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_lineage"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_lineage, input, options) as Promise<Ops["Entries_lineage"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Entries visible to the caller, optionally narrowed to one Space (`space_id`, which also takes `default` or `ext:<external_id>`). Memories and Agent profiles are not listed here. Ordered by id, descending; the order is stable while you page. `trashed=true` lists the trash instead: Entries that were deleted and can still be restored, each with `trash` (when it was trashed, and the path a file had). `q` and `state` narrow either list. A purged Entry is in neither list. A member with a `read_root` sees no trashed Entries. Needs `knowledge:read`.
   * `GET /v2/entries`
   */
  entriesList(input: { query?: NonNullable<Ops["Entries_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Entries_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_list, input, options) as Promise<Ops["Entries_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
   *
   * Planned: the Entries copied from this one that you can see, newest first.
   * `GET /v2/entries/{entry_id}/copies`
   */
  entriesListCopies(input: { pathParams: NonNullable<Ops["Entries_listCopies"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_listCopies"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_listCopies"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_listCopies"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_listCopies, input, options) as Promise<Ops["Entries_listCopies"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * List the versions of an Entry, newest first. A version with `proposal` is only a proposed change, never the current version; the Space owner and the Agent that wrote it see it in the list. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/versions`
   */
  entriesListVersions(input: { pathParams: NonNullable<Ops["Entries_listVersions"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_listVersions"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_listVersions"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_listVersions"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_listVersions, input, options) as Promise<Ops["Entries_listVersions"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return the processing progress of the Entry's latest version: `status`, `knowledge_state`, the current `stage` with `progress` and, while it waits, `queue`; when it failed, `error`. Search finds the version once `stage` is `enriching` or `ready`. Poll this after a 202 from ingest, or send `Prefer: wait` on the write instead. For many files at once, poll `GET /v2/spaces/{space_id}/processing`. `POST .../reprocess` retries a failed version. For a conversation batch or a file, text or web page distilled as document memory, `include=memory_changes` adds `memory_changes` once `memory.state` is `ready`: what distilling it added, updated or left unchanged. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/processing`
   */
  entriesProcessing(input: { pathParams: NonNullable<Ops["Entries_processing"]["parameters"]["path"]>; query?: NonNullable<Ops["Entries_processing"]["parameters"]["query"]>; headers?: NonNullable<Ops["Entries_processing"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_processing"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_processing, input, options) as Promise<Ops["Entries_processing"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Erase an Entry, live or trashed, with every version and its path. The Space's branches and checkpoints lose the file too, even where a branch had edited or moved it, any other branch file with the same bytes as one of its versions, and new files on the same branch with the bytes it has there. An edit of another file that a branch had moved to its path goes too. Other copies of a branch edit stay until their branch is deleted; other files on main stay. Cannot be undone. Needs `knowledge:manage` and the Space owner role. Storage quota is freed immediately; the job finishes the erasure.
   * `POST /v2/entries/{entry_id}/purge`
   */
  entriesPurge(input: { pathParams: NonNullable<Ops["Entries_purge"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_purge"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_purge"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_purge, input, options) as Promise<Ops["Entries_purge"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Read one Entry: its `file` (path, size, media type, and ETag) when it has a path, `latest_version_id`, `metadata`, and `occurred_at`. Needs `knowledge:read`. Returns 404 `not_found` if the Entry does not exist or the caller cannot see it.
   * `GET /v2/entries/{entry_id}`
   */
  entriesRead(input: { pathParams: NonNullable<Ops["Entries_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_read, input, options) as Promise<Ops["Entries_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one version of an Entry. A version's content never changes; its `status` does while it is processed. Returns 404 `not_found` if the version does not exist, belongs to another Entry, or cannot be seen by the caller. Needs `knowledge:read`.
   * `GET /v2/entries/{entry_id}/versions/{version_id}`
   */
  entriesReadVersion(input: { pathParams: NonNullable<Ops["Entries_readVersion"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_readVersion"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_readVersion"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_readVersion, input, options) as Promise<Ops["Entries_readVersion"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Retry the latest version if it failed; otherwise, process it again. If processing is already in flight, returns 409 `job_in_flight` with its `job_id`. Needs `knowledge:write`.
   * `POST /v2/entries/{entry_id}/reprocess`
   */
  entriesReprocess(input: { pathParams: NonNullable<Ops["Entries_reprocess"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_reprocess"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_reprocess"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_reprocess, input, options) as Promise<Ops["Entries_reprocess"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Restore a trashed Entry and its path. If the path is occupied, returns 409 `path_conflict` without renaming anything. A purged Entry returns 409. An Entry that is not in the trash is returned unchanged. Needs `knowledge:write`.
   * `POST /v2/entries/{entry_id}/restore`
   */
  entriesRestore(input: { pathParams: NonNullable<Ops["Entries_restore"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_restore"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Entries_restore"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_restore, input, options) as Promise<Ops["Entries_restore"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Write the content of an older version as a new version. Without `If-Match` the last write wins. Reverting to the latest version does nothing. The response carries the new version's `ETag`, as a file write does. Needs `knowledge:write`.
   * `POST /v2/entries/{entry_id}/revert`
   */
  entriesRevert(input: { pathParams: NonNullable<Ops["Entries_revert"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_revert"]["parameters"]["header"]>; body: NonNullable<Ops["Entries_revert"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Entries_revert"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_revert, input, options) as Promise<Ops["Entries_revert"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Change an Entry's `title`, `metadata`, `metadata_patch`, `memory_exclude`, or `occurred_at`; send at least one. A new `title` writes a new version; the others do not. A file's title is its name: rename or move it with `tree/operations`. Needs `knowledge:write`.
   * `PATCH /v2/entries/{entry_id}`
   */
  entriesUpdate(input: { pathParams: NonNullable<Ops["Entries_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_update"]["parameters"]["header"]>; body: NonNullable<Ops["Entries_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Entries_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_update, input, options) as Promise<Ops["Entries_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Replace the message of one version, at most 120 characters. The message is the only part of a version you can change. Only the Space owner can do this. Needs `knowledge:write`.
   * `PATCH /v2/entries/{entry_id}/versions/{version_id}/message`
   */
  entriesUpdateVersionMessage(input: { pathParams: NonNullable<Ops["Entries_updateVersionMessage"]["parameters"]["path"]>; headers?: NonNullable<Ops["Entries_updateVersionMessage"]["parameters"]["header"]>; body: NonNullable<Ops["Entries_updateVersionMessage"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Entries_updateVersionMessage"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Entries_updateVersionMessage, input, options) as Promise<Ops["Entries_updateVersionMessage"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Write and delete several text files in one request: 1 to 50 items, each `put` at most 64 KiB of UTF-8 text, and at most 1 MiB in total (413 `payload_too_large` over that). Each item commits on its own, in order, and the response has one result per item. `Prefer: handling=proposal` applies to every `put`: an item that becomes a proposal has status 202 and `proposal`. Deletes are never proposals. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/files/batch`
   */
  filesBatch(input: { pathParams: NonNullable<Ops["Files_batch"]["parameters"]["path"]>; query?: NonNullable<Ops["Files_batch"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_batch"]["parameters"]["header"]>; body: NonNullable<Ops["Files_batch"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Files_batch"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_batch, input, options) as Promise<Ops["Files_batch"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * `GET /v2/entries/{entry_id}/card` for the file at `path`: its summary, outline, memories, table shape and related files, without reading it. Main only: `branch` returns 422 because branch content is not processed. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/card`
   */
  filesCard(input: { pathParams: NonNullable<Ops["Files_card"]["parameters"]["path"]>; query: NonNullable<Ops["Files_card"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_card"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_card"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_card, input, options) as Promise<Ops["Files_card"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * `GET /v2/entries/{entry_id}/content-url` for the file at `path`, for the version a `snapshot` pinned, or for the file that was at the path at `as_of` (same rules as `GET files`). `branch` returns 422: branch bytes have no direct download yet. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/content-url`
   */
  filesContentUrl(input: { pathParams: NonNullable<Ops["Files_contentUrl"]["parameters"]["path"]>; query: NonNullable<Ops["Files_contentUrl"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_contentUrl"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_contentUrl"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_contentUrl, input, options) as Promise<Ops["Files_contentUrl"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Move a file to the trash: the editor role and `knowledge:write` are enough. `restore` in `tree/operations` brings
   * it back. A second delete returns 404; `files/batch` takes `Idempotency-Key` when a retry must tell the two apart.
   * A directory returns 404: use `tree/operations`. With `branch` the file is hidden on that branch and main is
   * untouched.
   * `DELETE /v2/spaces/{space_id}/files`
   */
  filesDelete(input: { pathParams: NonNullable<Ops["Files_delete"]["parameters"]["path"]>; query: NonNullable<Ops["Files_delete"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_delete"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_delete"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_delete, input, options) as Promise<Ops["Files_delete"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * `GET /v2/entries/{entry_id}/diff` for the file at `path`. A branch has its own `diff`, so `branch` here returns 422. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/diff`
   */
  filesDiff(input: { pathParams: NonNullable<Ops["Files_diff"]["parameters"]["path"]>; query: NonNullable<Ops["Files_diff"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_diff"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_diff"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_diff, input, options) as Promise<Ops["Files_diff"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The headers of the latest version, of the file on a `branch`, of the version a `snapshot` pinned, or of the file that was at the path at `as_of`, with `Content-Type` and `Content-Length`. No body. Needs `knowledge:read`.
   * `HEAD /v2/spaces/{space_id}/files`
   */
  filesHead(input: { pathParams: NonNullable<Ops["Files_head"]["parameters"]["path"]>; query: NonNullable<Ops["Files_head"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_head"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Files_head, input, options) as Promise<RawResponse>;
  }

  /**
   * `GET /v2/entries/{entry_id}/lineage` for the file at `path`. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/lineage`
   */
  filesLineage(input: { pathParams: NonNullable<Ops["Files_lineage"]["parameters"]["path"]>; query: NonNullable<Ops["Files_lineage"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_lineage"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_lineage"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_lineage, input, options) as Promise<Ops["Files_lineage"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Apply text edits. An `old_text` that matches nowhere returns 422 `edit_no_match`, and one that matches more than once without `replace_all` returns 422 `edit_ambiguous`; neither creates a version. `Prefer: handling=proposal` works as on `PUT`: the edits apply to the latest version and the whole result is proposed. Needs `knowledge:write`.
   * `PATCH /v2/spaces/{space_id}/files`
   */
  filesPatch(input: { pathParams: NonNullable<Ops["Files_patch"]["parameters"]["path"]>; query: NonNullable<Ops["Files_patch"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_patch"]["parameters"]["header"]>; body: NonNullable<Ops["Files_patch"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Files_patch"]["responses"][200]["content"]["application/json"] | Ops["Files_patch"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Files_patch, input, options) as Promise<Ops["Files_patch"]["responses"][200]["content"]["application/json"] | Ops["Files_patch"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * `view=raw` (default) returns bytes, `meta` the Entry, the rest a content view. `version` picks an older version,
   * except with `meta`. A directory returns 404: use `tree`. `text` on a text file works right after the write; other
   * views return 404 `content_not_ready` until processing finishes. With `view=raw`, `Range` returns one byte range as
   * 206; a range outside the file returns 416 `range_not_satisfiable`. Several ranges or a `Range` the server cannot
   * parse are ignored and return 200 with the whole file. With `branch`, a path the branch changed is served from the
   * branch and everything else from main's latest; changed paths have `raw`, `meta`, and, for text files, `text`, and
   * take no `version`.
   *
   * With `snapshot`, the file is read as the snapshot pinned it, even if it has since changed, moved, or gone to the
   * trash; every view except `meta` works (`meta` returns 422 `view_not_available`), and the response carries
   * `Mirabase-Snapshot-Id`.
   *
   * With `as_of`, the file that was at this path at that moment is read, at the version it had then; the response
   * carries `Mirabase-As-Of` and `Mirabase-Path`. The version comes from the Entry's version history; the path and
   * whether the file was in the trash come from the Space's change history, which is kept for 90 days, so an earlier
   * `as_of` returns 422 `as_of_out_of_range` (by Entry id there is no such limit). 404 means nothing was at the path
   * then, or what was there is not readable now (it is in the trash, purged, or outside your `read_root`). 409
   * `as_of_unresolved` means a file that existed then has been moved or renamed since and its earlier path is not on
   * record, so the answer for this path is unknown: read the Entry by id. Every view except `meta` works. The
   * generated memory files are views of the present and do not take it.
   *
   * `/.mirabase/memory/MEMORY.md` is a generated, read-only view of this Space's memory for an Agent starting work.
   * The same memories give the same bytes, so it is safe as a prompt-cache prefix. It is at most 2,000 tokens of text;
   * when some memories do not fit, a line says how many were left out and where to list them. It only has `view=raw`,
   * has no versions, is not listed in `tree`, and answers `If-None-Match` with 304. Writing to it returns 405
   * `virtual_file`.
   *
   * On deployments with memory dreaming enabled, `MEMORY.md` has sections (rules and preferences, decisions and
   * progress, facts), one memory per line ending in a reference such as `[m1]`, and a `References` table mapping each
   * reference to a memory id; it holds what people wrote and confirmed distilled memories, up to 2,000 tokens, and its
   * `ETag` starts with `mf2.`. A second generated file, `/.mirabase/memory/RECENT.md`, lists the memories written in
   * this Space in the last 7 days, candidates included, newest first, with `[r1]` references (`ETag` prefix `rf1.`);
   * it follows the same rules. Both show only memories you can see, so two callers can get different bytes. Elsewhere
   * `RECENT.md` is a reserved path.
   *
   * 503 `original_unavailable` means the stored bytes could not be read right now: retry later. Needs
   * `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files`
   */
  filesRead(input: { pathParams: NonNullable<Ops["Files_read"]["parameters"]["path"]>; query: NonNullable<Ops["Files_read"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<RawResponse> {
    return this.send(operationMeta.Files_read, input, options) as Promise<RawResponse>;
  }

  /**
   * `POST /v2/entries/{entry_id}/revert` for the file at `path`: write the content of an older version as a new version. Without `If-Match`, the last write wins; reverting to the latest version creates no new version. The response carries the new `ETag`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/files/revert`
   */
  filesRevert(input: { pathParams: NonNullable<Ops["Files_revert"]["parameters"]["path"]>; query: NonNullable<Ops["Files_revert"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_revert"]["parameters"]["header"]>; body: NonNullable<Ops["Files_revert"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Files_revert"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_revert, input, options) as Promise<Ops["Files_revert"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * `GET /v2/entries/{entry_id}/versions` for the file at `path`: its versions, newest first. Main only: `branch` returns 422 because a branch has no versions. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/files/versions`
   */
  filesVersions(input: { pathParams: NonNullable<Ops["Files_versions"]["parameters"]["path"]>; query: NonNullable<Ops["Files_versions"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_versions"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Files_versions"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Files_versions, input, options) as Promise<Ops["Files_versions"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Create or replace a file, at most 16 MiB. Returns 201 on create and 200 on update, both committed and readable.
   * Without `If-Match`, the last write wins. The same bytes and media type return 200 with `version_created: false`.
   * An Agent changing a file it does not own needs `write_mode: direct`, or the request returns 403
   * `proposal_required`; with `Prefer: handling=proposal`, the write becomes a proposal instead and returns 202 with
   * `Preference-Applied: handling=proposal`, and the file does not change until a reviewer approves it. `If-Match`
   * still applies, and identical content still returns 200. A member with a `write_root` gets 403 `outside_write_root`
   * for a path outside it. A busy Space returns 409 `space_busy` with `Retry-After`. With `branch` the bytes land on
   * the branch: no version, no processing, no `writes` until a merge, and the response is `DevBranchFileWrite`. A
   * write that becomes a proposal cannot carry `occurred_at`, `metadata`, or `memory_exclude` (returns 422). An author
   * holds at most 100 open proposals in a Space; one more returns 409 `too_many_open_proposals`. A branch holds at
   * most `branch_paths` paths (`GET /v2/limits`); a write that would exceed it returns 409 `branch_too_large`. Needs
   * `knowledge:write`.
   * `PUT /v2/spaces/{space_id}/files`
   */
  filesWrite(input: { pathParams: NonNullable<Ops["Files_write"]["parameters"]["path"]>; query: NonNullable<Ops["Files_write"]["parameters"]["query"]>; headers?: NonNullable<Ops["Files_write"]["parameters"]["header"]>; body: Uint8Array | string; contentType?: string }, options?: RequestOptions): Promise<Ops["Files_write"]["responses"][200]["content"]["application/json"] | Ops["Files_write"]["responses"][201]["content"]["application/json"] | Ops["Files_write"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Files_write, input, options) as Promise<Ops["Files_write"]["responses"][200]["content"]["application/json"] | Ops["Files_write"]["responses"][201]["content"]["application/json"] | Ops["Files_write"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * List the requests to forget that are in effect, newest first, each with the memories it retired. Users make them in conversations; on deployments that only record them (`MIRABASE_MEMORY_DIRECTIVES=report`) `memories` is always empty. A memory whose Entry you cannot see is left out. Needs `knowledge:read`.
   * `GET /v2/forget-requests`
   */
  forgetRequestsList(input: { query?: NonNullable<Ops["ForgetRequests_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["ForgetRequests_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["ForgetRequests_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ForgetRequests_list, input, options) as Promise<Ops["ForgetRequests_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Undo a request to forget: the memories it retired come back with the status they had, the request is withdrawn (ingesting the same conversation again does not bring it back), and masking stops. A memory another request in effect also covers stays retired; a memory whose sources are all in the trash comes back when they are restored. Recorded in the audit log as `memory.forget_request.undo`. A request that is not in effect, or that you cannot see, returns 404 `not_found`; a second undo returns 404. A request that retired memories outside your read scope returns 403 `forbidden`. Needs `memory:confirm`.
   * `POST /v2/forget-requests/{request_id}/undo`
   */
  forgetRequestsUndo(input: { pathParams: NonNullable<Ops["ForgetRequests_undo"]["parameters"]["path"]>; headers?: NonNullable<Ops["ForgetRequests_undo"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ForgetRequests_undo"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ForgetRequests_undo, input, options) as Promise<Ops["ForgetRequests_undo"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The authenticated principal, the key in use, and the effective capabilities. Needs no capability, so a key that lost all of them can still see what it has left.
   * `GET /v2/whoami`
   */
  identityWhoami(input: { headers?: NonNullable<Ops["Identity_whoami"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Identity_whoami"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Identity_whoami, input, options) as Promise<Ops["Identity_whoami"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Add a source that has no path: each call creates one Entry. Ingesting the same text or URL twice creates two Entries; use `Idempotency-Key` for retries. A conversation batch identical to one already stored in the Space returns that batch's receipt with `deduplicated: true` instead of a second Entry. To get a conversation's memories in the same call, send `Prefer: wait=N; for=memories` (N at most 30): the response is held until the batch is distilled and carries `memory_changes`. If that takes longer, the response is the usual receipt with `memory.state: "pending"`; poll `GET /v2/entries/{entry_id}/processing?include=memory_changes`. A batch that will not be distilled answers at once; on `url` and `text` the preference waits as plain `wait` does, up to 10 seconds. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/ingest`
   */
  ingestIngest(input: { pathParams: NonNullable<Ops["Ingest_ingest"]["parameters"]["path"]>; headers?: NonNullable<Ops["Ingest_ingest"]["parameters"]["header"]>; body: NonNullable<Ops["Ingest_ingest"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Ingest_ingest"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Ingest_ingest, input, options) as Promise<Ops["Ingest_ingest"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Stop a job and return it as `GET /v2/jobs/{job_id}` reads it afterwards. Calling it again, or on a job that already finished, returns the job unchanged, so a retry needs no `Idempotency-Key`. A processing job: queued stages of its version stop, a running stage stops at its next check, and an unfinished version ends `failed` with `error.code: cancelled` (`POST /v2/entries/{entry_id}/reprocess` starts it again); a version that already finished stays as it is, but its summary, classification, memory, and cue steps still queued or running stop (a side-stage job then reads `cancelled`). A `cleanup`, `purge`, or `projection` job returns 409 `conflict`. A tree job (`tjb_`): a queued one ends `failed` with `error.code: cancelled` at once; a running one stops before its next chunk, so the response may still say `running` and you poll the job; while a chunk is committing the request can return 409 `space_busy` with `Retry-After`, and a retry goes through. Chunks already done stay done, as when the job fails for another reason. A dream (`drm_`) returns 409 `conflict`; undo it with `POST /v2/memory/dreams/{dream_id}/undo`. A job you cannot read is 404; a viewer gets 403, and a member with a write root gets 403 `outside_write_root` for an Entry outside it. Needs `knowledge:write`.
   * `POST /v2/jobs/{job_id}/cancel`
   */
  jobsCancel(input: { pathParams: NonNullable<Ops["Jobs_cancel"]["parameters"]["path"]>; headers?: NonNullable<Ops["Jobs_cancel"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Jobs_cancel"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Jobs_cancel, input, options) as Promise<Ops["Jobs_cancel"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read a job's status, progress, and result: a processing job from `ingest`, `reprocess`, or a purge, a tree job, or a dream. A tree job (`tjb_`) reports `progress` and `result` as it goes. A failed tree job keeps what it already did: a delete restores with `result.delete_batch_id`, a merge continues with another merge. On deployments with memory dreaming enabled, a dream (`drm_`) has `stage: memory.dream` and no `result`; its report is `GET /v2/memory/dreams/{dream_id}`. A finished processing job of a file version is deleted some time after the version was replaced, 30 days by default, and then returns 404 like an unknown id. Needs `knowledge:read`.
   * `GET /v2/jobs/{job_id}`
   */
  jobsRead(input: { pathParams: NonNullable<Ops["Jobs_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Jobs_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Jobs_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Jobs_read, input, options) as Promise<Ops["Jobs_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Computes a sum, count, average, maximum or minimum over a whole table of a document in this Space, with the
   * operation, column and conditions given explicitly: the same exact arithmetic as the computed tables of context
   * packs, over every data row, without a model. The result names the rows matched and the conditions used. A table
   * or request that cannot be computed exactly is 422 `table_not_computable` with the reason; an unknown column is
   * 422 `validation_error`. It changes nothing, but takes a retrieval slot, like a search (429 `rate_limited` with
   * `limit: "concurrency"` when none frees up). Only on deployments with the knowledge layer enabled; elsewhere 404.
   * Needs `knowledge:read` and a Space you can see.
   * `POST /v2/spaces/{space_id}/knowledge/tables/{entry_id}/aggregate`
   */
  knowledgeAggregate(input: { pathParams: NonNullable<Ops["Knowledge_aggregate"]["parameters"]["path"]>; headers?: NonNullable<Ops["Knowledge_aggregate"]["parameters"]["header"]>; body: NonNullable<Ops["Knowledge_aggregate"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Knowledge_aggregate"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_aggregate, input, options) as Promise<Ops["Knowledge_aggregate"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The entities the facts of a Space name, such as people, places and products: each with how many of your facts
   * name it and when their evidence was first and last observed. Built from the facts distillation already wrote; no
   * model is called. An entity is listed only when you can read at least one of its facts, and its counts and dates
   * cover only those. Paged with `cursor`; a `cursor` from another list is 422 `validation_error`. A console session
   * may list entities; it takes a retrieval slot, like the map. Only on deployments with the knowledge layer enabled;
   * elsewhere 404. Needs `knowledge:read` and a Space you can see.
   * `GET /v2/spaces/{space_id}/knowledge/entities`
   */
  knowledgeEntities(input: { pathParams: NonNullable<Ops["Knowledge_entities"]["parameters"]["path"]>; query?: NonNullable<Ops["Knowledge_entities"]["parameters"]["query"]>; headers?: NonNullable<Ops["Knowledge_entities"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Knowledge_entities"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_entities, input, options) as Promise<Ops["Knowledge_entities"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * One entity with the facts you can read that name it, each with its quote and source. With `space_id`, only facts
   * of that Space. An entity none of whose facts you can read is 404 `not_found`, the same as one that does not exist.
   * Facts are paged with `cursor`. A console session may read an entity. Only on deployments with the knowledge layer
   * enabled; elsewhere 404. Needs `knowledge:read`.
   * `GET /v2/knowledge/entities/{entity_id}`
   */
  knowledgeEntity(input: { pathParams: NonNullable<Ops["Knowledge_entity"]["parameters"]["path"]>; query?: NonNullable<Ops["Knowledge_entity"]["parameters"]["query"]>; headers?: NonNullable<Ops["Knowledge_entity"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Knowledge_entity"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_entity, input, options) as Promise<Ops["Knowledge_entity"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * One knowledge item by id. A fact with `view=evidence` lists every quote behind it: the file, the version,
   * `char_start` and `char_end` (code points, usable as `offset` with `view=text`), and up to `window` characters
   * around the quote; quotes that do not fit in `budget_tokens` are left out (`truncated`). The text around a quote is
   * masked by forget requests in effect, as search masks a passage: a sentence a user asked to forget is replaced by a
   * placeholder, and a sentence cut off at the edge of the text read is left out while a request is in effect.
   * `view=evidence` takes a retrieval slot, like a search (429 `rate_limited` with `limit: "concurrency"` when none
   * frees up). A console session may read an item, which counts against the plan's read rate; its evidence has the
   * quotes and their places but no text around them (`window` is 0, and the window fields are absent). A table lists
   * its column types when it can be aggregated; reading a table item takes a retrieval slot, like the aggregate. An attention item is the
   * document's current state. `view` and `window` apply to facts only (422 `validation_error` otherwise). An item you
   * cannot read, or one that no longer exists or needs attention, is 404 `not_found`. Only on deployments with the
   * knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
   * `GET /v2/knowledge/items/{item_id}`
   */
  knowledgeGet(input: { pathParams: NonNullable<Ops["Knowledge_get"]["parameters"]["path"]>; query?: NonNullable<Ops["Knowledge_get"]["parameters"]["query"]>; headers?: NonNullable<Ops["Knowledge_get"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Knowledge_get"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_get, input, options) as Promise<Ops["Knowledge_get"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Knowledge items of a Space. `type=fact` (default) lists document facts, each one statement merged across the files
   * that state it, with how many files and independent sources state it, a quote and its dates; `table` lists tables;
   * `attention` lists documents that need attention (`attention:<kind>` one kind). `q` matches words literally;
   * `figures=true` keeps facts that carry a number; `topic` keeps the facts of one topic of the map and adds each
   * fact's readable source `files` (an unknown topic, or one with no fact you can read, lists none). Items are paged with `cursor`, and whole items are left out to
   * stay within `budget_tokens` (`truncated`). With `query` the items are found by meaning instead: this runs one
   * search (`POST /v2/retrieval/search`: the same retrieval slot, limits and trace, and it is charged as a search),
   * maps each hit to the facts it carries, its table, or else the passage itself (`type: "passage"`), and returns
   * them in retrieval order, not paged. Without `query` this call never answers 402. `query` with `q`, `topic`,
   * `cursor`, `sort` or `type=attention` is 422 `validation_error`; a `cursor` from another query is 422. A console
   * session may list items but not use `query` (403 `api_key_required`); its lists count against the plan's read rate.
   * Only on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read` and a Space you can
   * see.
   * `GET /v2/spaces/{space_id}/knowledge/items`
   */
  knowledgeItems(input: { pathParams: NonNullable<Ops["Knowledge_items"]["parameters"]["path"]>; query?: NonNullable<Ops["Knowledge_items"]["parameters"]["query"]>; headers?: NonNullable<Ops["Knowledge_items"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Knowledge_items"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_items, input, options) as Promise<Ops["Knowledge_items"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The knowledge map of a Space: its sources (files and independent sources), document facts, tables with their
   * columns, what needs attention, and `coverage`, how far fact extraction has got. Every count covers only what you
   * can read, and is read when you ask: nothing is generated and no model is called. `map_id` is a digest of the map
   * and its `ETag`: send it as `If-None-Match` to get 304 while the map is the same. On deployments that group sources
   * into topics, `topics` lists them; a topic's name is system-generated unless `label_source` is `owner`, and is not
   * a statement of any source. When the map does not fit in `budget_tokens`, tables, then topic descriptions, then
   * folders, then topics, then kinds are left out, `truncated` is true and `next` says where to read the rest. The
   * same map is the file `/.mirabase/knowledge/INDEX.md` as Markdown. Task records (files at
   * `.mirabase/tasks/<yyyy-mm>/task_<id>.md` written as records, so excluded from memory) are system files and never
   * part of the map, its items or its topics; any other file in such a directory is an ordinary source. A console
   * session may read the map; it counts against the plan's read rate and takes a retrieval slot, like a search. Only
   * on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read` and a Space you can see.
   * `GET /v2/spaces/{space_id}/knowledge`
   */
  knowledgeMap(input: { pathParams: NonNullable<Ops["Knowledge_map"]["parameters"]["path"]>; query?: NonNullable<Ops["Knowledge_map"]["parameters"]["query"]>; headers?: NonNullable<Ops["Knowledge_map"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Knowledge_map"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Knowledge_map, input, options) as Promise<Ops["Knowledge_map"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Create a management key. Only the account Owner can, signed in as a person: a console session or an OIDC sign-in,
   * or the root key on a deployment without either. Any other key returns 403 `forbidden`, a management key and a
   * root key with fewer capabilities than the Owner included. The key cannot outlive the root key that creates it.
   *
   * The token starts with `mb_manage_` and is returned once: it cannot be shown again or rotated. An account has at
   * most five live ones (409 `management_key_limit_reached`). The key stops working when its Owner is no longer the
   * account's Owner. With `Idempotency-Key`, a repeated request returns the same key without `token`. Needs no
   * capability.
   * `POST /v2/management-keys`
   */
  managementKeysCreate(input: { headers?: NonNullable<Ops["ManagementKeys_create"]["parameters"]["header"]>; body: NonNullable<Ops["ManagementKeys_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["ManagementKeys_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.ManagementKeys_create, input, options) as Promise<Ops["ManagementKeys_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * The account's management keys, live ones first, then the most recently created; at most 100. Never a token. The account Owner only; a management key sees itself. Needs no capability.
   * `GET /v2/management-keys`
   */
  managementKeysList(input: { headers?: NonNullable<Ops["ManagementKeys_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["ManagementKeys_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ManagementKeys_list, input, options) as Promise<Ops["ManagementKeys_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Revoke a management key. The keys it issued belong to your Agents and keep working, unless `revoke_issued_keys=true`. The account Owner can revoke any of them, with a key that has all of the Owner's capabilities or signed in; a management key can revoke itself. Repeating the request is safe. Needs no capability.
   * `DELETE /v2/management-keys/{key_id}`
   */
  managementKeysRevoke(input: { pathParams: NonNullable<Ops["ManagementKeys_revoke"]["parameters"]["path"]>; query?: NonNullable<Ops["ManagementKeys_revoke"]["parameters"]["query"]>; headers?: NonNullable<Ops["ManagementKeys_revoke"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["ManagementKeys_revoke"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.ManagementKeys_revoke, input, options) as Promise<Ops["ManagementKeys_revoke"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * MCP handshake over Streamable HTTP. `Accept: text/event-stream` alone returns 405: this service does not push. Needs no capability of its own: `tools` lists only the tools the key's capabilities allow.
   * `GET /mcp`
   */
  mcpHandshake(input: { query?: NonNullable<Ops["Mcp_handshake"]["parameters"]["query"]>; headers?: NonNullable<Ops["Mcp_handshake"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Mcp_handshake"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Mcp_handshake, input, options) as Promise<Ops["Mcp_handshake"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The MCP JSON-RPC endpoint. A request is rate limited as a read, and each tool call is then
   * limited as the `/v2` request it makes, so one tool call uses two tokens.
   * Needs no capability of its own: each tool checks the capability it needs, and `tools/list` lists only the
   * tools the key's capabilities allow.
   *
   * `x-mirabase-mcp-tools` on this operation lists every tool as `tools/list` returns it: `name`, `title`,
   * `description`, `annotations`, `inputSchema`, and, for the read-only tools with a stable result, `outputSchema`.
   * A tool with `feature` exists only on deployments that enable that feature.
   *
   * A management key made with `agent_use` gets the seven tools of `x-mirabase-mcp-manage-tools` here instead, and
   * none of the others. A management key without it gets 403 `management_key_route_unavailable`.
   *
   * Supported protocol versions are `2025-11-25`, `2025-06-18`, `2025-03-26`, and `2024-11-05`. `initialize` uses the
   * version the client asks for when it is supported, otherwise `2025-11-25`. Later requests follow the
   * `MCP-Protocol-Version` header: without it a request is treated as `2025-03-26`, and an unsupported version
   * returns 400 with JSON-RPC error `-32000`. From `2025-06-18`, `tools/list` includes `outputSchema` and a
   * successful call of such a tool also returns `structuredContent`. Arguments that do not match `inputSchema` return
   * JSON-RPC error `-32602` before `2025-11-25`, and from `2025-11-25` a tool result with `isError: true` and code
   * `validation_error`.
   * `POST /mcp`
   */
  mcpRpc(input: { query?: NonNullable<Ops["Mcp_rpc"]["parameters"]["query"]>; headers?: NonNullable<Ops["Mcp_rpc"]["parameters"]["header"]>; body: Uint8Array | string; contentType?: string }, options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.Mcp_rpc, input, options) as Promise<string>;
  }

  /**
   * MCP handshake of the full toolset. Same as `GET /mcp` for an API key. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
   * `GET /mcp/full`
   */
  mcpToolsetsFullHandshake(input: { query?: NonNullable<Ops["McpToolsets_fullHandshake"]["parameters"]["query"]>; headers?: NonNullable<Ops["McpToolsets_fullHandshake"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["McpToolsets_fullHandshake"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.McpToolsets_fullHandshake, input, options) as Promise<Ops["McpToolsets_fullHandshake"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The MCP JSON-RPC endpoint with the full toolset of `x-mirabase-mcp-tools` on `POST /mcp`. Same rules as `POST /mcp`. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
   * `POST /mcp/full`
   */
  mcpToolsetsFullRpc(input: { query?: NonNullable<Ops["McpToolsets_fullRpc"]["parameters"]["query"]>; headers?: NonNullable<Ops["McpToolsets_fullRpc"]["parameters"]["header"]>; body: Uint8Array | string; contentType?: string }, options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.McpToolsets_fullRpc, input, options) as Promise<string>;
  }

  /**
   * MCP handshake of the lean toolset. Same rules as `GET /mcp`. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
   * `GET /mcp/lean`
   */
  mcpToolsetsLeanHandshake(input: { headers?: NonNullable<Ops["McpToolsets_leanHandshake"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["McpToolsets_leanHandshake"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.McpToolsets_leanHandshake, input, options) as Promise<Ops["McpToolsets_leanHandshake"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The MCP JSON-RPC endpoint with the lean toolset: `mira_search`, `mira_read`, `mira_save`, `mira_forget`,
   * `mira_list_spaces` and `mira_history`, listed in `x-mirabase-mcp-lean-tools`. Protocol negotiation, rate limits, and error results are
   * those of `POST /mcp`. Every lean tool declares `outputSchema`, so from `2025-06-18` a successful call also returns
   * `structuredContent`. `mira_save` requires `kind`. Needs no capability of its own: each tool checks the capability it
   * needs. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
   * `POST /mcp/lean`
   */
  mcpToolsetsLeanRpc(input: { headers?: NonNullable<Ops["McpToolsets_leanRpc"]["parameters"]["header"]>; body: Uint8Array | string; contentType?: string }, options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.McpToolsets_leanRpc, input, options) as Promise<string>;
  }

  /**
   * Replace a memory with what you say instead. Needs `memory:confirm`. The old one is closed and does not come back. A distilled fact or a memory written as an Entry is replaced by a new memory Entry in the same Space, which only the Space owner or an Agent can write, so the response has a new `id`; `supersedes` names the old one. An account memory is replaced by another account memory. A memory written as an Entry that was already replaced returns 409 `memory_superseded`.
   * `POST /v2/memories/{memory_id}/correct`
   */
  memoriesCorrect(input: { pathParams: NonNullable<Ops["Memories_correct"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_correct"]["parameters"]["header"]>; body: NonNullable<Ops["Memories_correct"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Memories_correct"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_correct, input, options) as Promise<Ops["Memories_correct"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Write a memory that is already confirmed. `account` needs `memory:confirm`. `project` needs `memory:confirm` and `knowledge:write`, and a person must own the Space (an Agent in `proposal` mode cannot write `project`). `agent` needs `knowledge:write` and an Agent key, and writes that Agent's own memory. To propose candidate memories rather than write confirmed ones, ingest a conversation. A `project` or `agent` memory whose `text` matches a current memory of the same Space, scope, and `kind` is not written twice: the endpoint returns 200 with the existing memory (and pins it if you sent `pinned: true`). A statement worded differently is a new memory; for `project`, the answer then lists the close memories that also count (`similar`).
   * `POST /v2/memories`
   */
  memoriesCreate(input: { headers?: NonNullable<Ops["Memories_create"]["parameters"]["header"]>; body: NonNullable<Ops["Memories_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Memories_create"]["responses"][200]["content"]["application/json"] | Ops["Memories_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_create, input, options) as Promise<Ops["Memories_create"]["responses"][200]["content"]["application/json"] | Ops["Memories_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Forget a memory, or erase it with `mode=erase`. A distilled fact needs `knowledge:write` and the editor role in the Space; a memory written as an Entry needs `knowledge:write`; an account memory needs `memory:confirm`. By default (`mode=forget`) the memory is hidden at once from lists, reads by id, search, context packs, answers, `MEMORY.md` and MCP, and kept for 30 days (`erases_at` in the receipt): `GET /v2/memories?status=forgotten` lists it and `POST /v2/memories/{memory_id}/restore` brings it back until then; after that what the forget hid is erased as with `mode=erase`, also when its source Entry is in the trash by then. The same sentence distilled from other Entries of the Space that you can read, and the older wordings it replaced, are hidden with it; copies in Entries outside your read scope are left as they are; while it is forgotten, distilling its source again does not write it back under any id or wording. `mode=erase` removes the text for good, from a memory in effect or a forgotten one: it does not return when its source is republished, restored, edited, or moved, the same sentence is not distilled again in that Space, and nothing restores it. An account memory is always erased (`status: "erased"` with `mode=erase`; for compatibility the default mode reports `status: "forgotten"` with `restorable: false`). Erasing it waits up to 5 seconds for another erase in the same tenant; past that the call returns 409 `operation_in_progress` (`retryable: true`), although the memory is already hidden; calling again then finishes the erase instead of returning 404. The source Entry is untouched in both modes. Before this release `DELETE` always erased; send `mode=erase` to keep that behaviour (deletion requests that must remove the text at once). A second call on the same memory returns 404 `not_found`, except `mode=erase` on a forgotten one. A request to forget that keeps memories retired returns 409 `conflict`: undo it with `POST /v2/forget-requests/{request_id}/undo`, which restores them. To keep an Entry from being distilled at all, set `memory_exclude` on it.
   * `DELETE /v2/memories/{memory_id}`
   */
  memoriesForget(input: { pathParams: NonNullable<Ops["Memories_forget"]["parameters"]["path"]>; query?: NonNullable<Ops["Memories_forget"]["parameters"]["query"]>; headers?: NonNullable<Ops["Memories_forget"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Memories_forget"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_forget, input, options) as Promise<Ops["Memories_forget"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * List memories, newest first. Without `status` you get `candidate` and `confirmed`; ask for `rejected`, `superseded` or `forgotten` by name (`forgotten` lists what `POST /v2/memories/{memory_id}/restore` can bring back, and needs `knowledge:write` and `memory:confirm` as well). Account memory is listed for its owner only, and not when `space_id` is set. Requesting `scope=account` as an Agent or with a narrowed key returns 403. On deployments with memory dreaming enabled, distilled memories that say the same sentence are listed once per group (`group_id`, `sources`), and pages count groups. With `as_of` the list is the project and agent memories as they stood at that moment: recorded by then, from a source that was not in the trash then, with the status they had (a memory corrected or rejected since reads as it was before; one confirmed since reads as confirmed, because reviews carry no time) and only the `valid_to` and `replaced_by` known then. It is a filter over what the list returns without it: a forgotten memory, and a memory retired because its source was edited, excluded or withdrawn, or whose wording was rewritten after that moment, is not returned. Account memories have no history: `scope=account` with `as_of` returns 422. The history of memories is kept for 90 days; an earlier moment returns 422 `as_of_out_of_range`. A page that takes longer than about five seconds to read returns 504 `deadline_exceeded`: narrow the list with `q`, `kind`, `status` or `entry_id`, or retry later. Needs `knowledge:read`; `status=forgotten` also needs `knowledge:write` and `memory:confirm`.
   * `GET /v2/memories`
   */
  memoriesList(input: { query?: NonNullable<Ops["Memories_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Memories_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Memories_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_list, input, options) as Promise<Ops["Memories_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The Entry versions a memory rests on, with quotes where there are any. Needs `knowledge:read`.
   * `GET /v2/memories/{memory_id}/provenance`
   */
  memoriesProvenance(input: { pathParams: NonNullable<Ops["Memories_provenance"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_provenance"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Memories_provenance"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_provenance, input, options) as Promise<Ops["Memories_provenance"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one memory. A distilled fact's id contains `:`, so percent-encode it in the path. A memory you cannot see returns 404 `not_found`, the same as one that does not exist. With `as_of` the memory is read as it stood at that moment, by the rules of the list (the response carries `Mirabase-As-Of`); one that was not held then returns 404, and an account memory returns 422 (`as_of_not_supported` under the `2026-12` contract of reads at a moment, `validation_error` before). Needs `knowledge:read`.
   * `GET /v2/memories/{memory_id}`
   */
  memoriesRead(input: { pathParams: NonNullable<Ops["Memories_read"]["parameters"]["path"]>; query?: NonNullable<Ops["Memories_read"]["parameters"]["query"]>; headers?: NonNullable<Ops["Memories_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Memories_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_read, input, options) as Promise<Ops["Memories_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Bring back a memory forgotten with `DELETE /v2/memories/{memory_id}`, with what was forgotten with it: it is read, retrieved and used in context again, as it was. Needs what forgetting it needed (`knowledge:write`, the editor role in the Space with direct write mode for a distilled fact, the Space owner or the memory's author for a memory written as an Entry) and, for a project memory, `memory:confirm`; an Agent's own memory needs only `knowledge:write`. Only the memories within your read scope come back; any that a wider forget hid outside it stay forgotten for a caller who can read them. Who forgot does not matter: any caller with this access can restore a memory another principal or key forgot (account Owners and Admins see who forgot in `forgotten_by` of `GET /v2/memories?status=forgotten`). A memory that is not forgotten, or was erased, returns 404 `not_found`, as does a second restore. 409 `memory_held_by_forget_request`: a request to forget made in a conversation also covers it; undo that request first. 409 `memory_not_restorable`: its source was distilled again without it. A memory written as an Entry comes back only through this endpoint; `POST /v2/entries/{entry_id}/restore` on it returns 409 `memory_forgotten`.
   * `POST /v2/memories/{memory_id}/restore`
   */
  memoriesRestore(input: { pathParams: NonNullable<Ops["Memories_restore"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_restore"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Memories_restore"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_restore, input, options) as Promise<Ops["Memories_restore"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Review a candidate memory. Needs `memory:confirm`. `confirm` makes it `confirmed`, so retrieval uses it; `reject` makes it `rejected`, and the same sentence is not distilled again in that Space. Repeating a decision returns the memory unchanged; the opposite decision returns 409 `memory_already_reviewed` (`conflict` on an account memory). To remove a confirmed memory, forget it.
   * `POST /v2/memories/{memory_id}/review`
   */
  memoriesReview(input: { pathParams: NonNullable<Ops["Memories_review"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_review"]["parameters"]["header"]>; body: NonNullable<Ops["Memories_review"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Memories_review"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_review, input, options) as Promise<Ops["Memories_review"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Take back a memory you wrote or a correction you made, within 30 minutes. Needs `memory:confirm`. Call it on the new memory: it is erased and what it replaced comes back in `restored`. After the 30-minute window or once another memory has superseded it, the endpoint returns 409 (`undo_window_expired` or `memory_superseded` on a memory written as an Entry, `conflict` on an account memory). Calling undo on a distilled fact returns 409 `undo_not_applicable`: nobody wrote it; to take back a forget, use `POST /v2/memories/{memory_id}/restore`. Undoing a memory written as an Entry a second time returns 404, because the first undo erased it.
   * `POST /v2/memories/{memory_id}/undo`
   */
  memoriesUndo(input: { pathParams: NonNullable<Ops["Memories_undo"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_undo"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Memories_undo"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_undo, input, options) as Promise<Ops["Memories_undo"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Pin or unpin a memory written as an Entry, or set `valid_to` to close a distilled fact or an account memory. Sending a field that does not apply to this memory type returns 422. Updating a candidate memory returns 409 (`memory_pending_review` on a distilled fact, `conflict` on an account memory); review it first. Needs `knowledge:write` for a Space memory, or `memory:confirm` for an account memory.
   * `PATCH /v2/memories/{memory_id}`
   */
  memoriesUpdate(input: { pathParams: NonNullable<Ops["Memories_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Memories_update"]["parameters"]["header"]>; body: NonNullable<Ops["Memories_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Memories_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Memories_update, input, options) as Promise<Ops["Memories_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The changes a dream made, in order, limited to memories whose source you can see. Needs `knowledge:read`. Only on
   * deployments with memory dreaming enabled; elsewhere 404.
   * `GET /v2/memory/dreams/{dream_id}/actions`
   */
  memoryDreamsActions(input: { pathParams: NonNullable<Ops["MemoryDreams_actions"]["parameters"]["path"]>; query?: NonNullable<Ops["MemoryDreams_actions"]["parameters"]["query"]>; headers?: NonNullable<Ops["MemoryDreams_actions"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryDreams_actions"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_actions, input, options) as Promise<Ops["MemoryDreams_actions"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Every pair of memories this dream asked a model to compare, oldest first: proposals it wrote, judgments it only
   * recorded (the `shadow` setting), and ones it `discarded` (they keep no text, only the reason). Needs
   * `knowledge:read`; you see a judgment only when you can see the source of every member. Only on deployments with
   * memory dreaming enabled; elsewhere 404.
   * `GET /v2/memory/dreams/{dream_id}/judgments`
   */
  memoryDreamsJudgments(input: { pathParams: NonNullable<Ops["MemoryDreams_judgments"]["parameters"]["path"]>; query?: NonNullable<Ops["MemoryDreams_judgments"]["parameters"]["query"]>; headers?: NonNullable<Ops["MemoryDreams_judgments"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryDreams_judgments"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_judgments, input, options) as Promise<Ops["MemoryDreams_judgments"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Dreams of this Space, newest first. Needs `knowledge:read` and a Space you can see; an `agent` dream is listed only
   * for that Agent and the Space owner. Only on deployments with memory dreaming enabled; elsewhere 404.
   * `GET /v2/spaces/{space_id}/memory/dreams`
   */
  memoryDreamsList(input: { pathParams: NonNullable<Ops["MemoryDreams_list"]["parameters"]["path"]>; query?: NonNullable<Ops["MemoryDreams_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["MemoryDreams_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryDreams_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_list, input, options) as Promise<Ops["MemoryDreams_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * One dream's report. Needs `knowledge:read`; returns 404 for a dream you cannot see. Only on deployments with
   * memory dreaming enabled; elsewhere 404.
   * `GET /v2/memory/dreams/{dream_id}`
   */
  memoryDreamsRead(input: { pathParams: NonNullable<Ops["MemoryDreams_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryDreams_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryDreams_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_read, input, options) as Promise<Ops["MemoryDreams_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Start a dream now, always as a job: returns 202 with `job_id` (the dream id) and `Location`; follow it with
   * `GET /v2/jobs/{job_id}`. Dreams also run on their own when a scope has new memories. A dream checks each distilled
   * memory's quotes against the current version of its source and marks the ones whose quotes are all gone as
   * `dormant` (`quote_missing`); it never marks a memory a person confirmed this way (an approved candidate, or one
   * distilled from a conversation ingested with `memory:confirm`), never brings back forgotten ones, and never crosses
   * scopes. `status: "confirmed"` also covers distilled memories that took effect without review; only those get
   * `quote_missing`. Then it looks for unused distilled memories (counted in `counts.dormancy_candidates`): under the
   * Space setting `dormancy: "report"`, the default, it only reports them; under `apply` it marks them `dormant`
   * (`unused`), and they wake up when served again. Rules and preferences are never marked `unused` (`quote_missing`
   * still applies to them); memories a person confirmed are never marked. The `project` scope needs `knowledge:write`,
   * `memory:confirm`, and editor, not an Agent in `proposal` mode (403 `proposal_required`), and no `write_root` or
   * `read_root` in the Space (403 `outside_write_root`); an Agent key's own `agent` scope needs `knowledge:write` and
   * editor. A delegated grant returns 403. One dream per scope runs at a time (409 `dream_run_in_flight`); with the
   * Space setting `off`, returns 409 `dreaming_disabled`. Only on deployments with memory dreaming enabled; elsewhere
   * 404. The body can be left out, the same as `{}`.
   * `POST /v2/spaces/{space_id}/memory/dreams`
   */
  memoryDreamsStart(input: { pathParams: NonNullable<Ops["MemoryDreams_start"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryDreams_start"]["parameters"]["header"]>; body?: NonNullable<Ops["MemoryDreams_start"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemoryDreams_start"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_start, input, options) as Promise<Ops["MemoryDreams_start"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Take back what a finished dream did, action by action, and return its report; its open proposals become
   * `withdrawn`, and approved `merge` and `supersede` proposals are reversed. The same rights as starting it. A memory
   * that changed since (forgotten, confirmed, corrected, re-distilled, or taken over by a later dream) is left alone
   * and counts in `conflict_skipped`; for an approved proposal, so does a change to the memory that stayed. A
   * forgotten memory never comes back. Confirming does not block undoing an `unused` mark. `reported` actions changed
   * nothing and are not undone. Later dreams do not redo an undone action on the same version of the memory (each
   * reason on its own), and do not propose an undone pair again. Allowed until 30 days after the dream finished, or
   * after its last approved proposal if that is later, or until three later dreams of the scope succeed after that
   * moment, whichever comes first (409 `conflict` after); a dream still running returns 409 `dream_run_in_flight`;
   * undoing it again returns the report. Only on deployments with memory dreaming enabled; elsewhere 404. Needs
   * `knowledge:write`; the `project` scope also needs `memory:confirm`.
   * `POST /v2/memory/dreams/{dream_id}/undo`
   */
  memoryDreamsUndo(input: { pathParams: NonNullable<Ops["MemoryDreams_undo"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryDreams_undo"]["parameters"]["header"]>; body?: NonNullable<Ops["MemoryDreams_undo"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemoryDreams_undo"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryDreams_undo, input, options) as Promise<Ops["MemoryDreams_undo"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Carry out a `merge` or `supersede` proposal: `plan.close` is closed (status `superseded`), and so is any memory
   * saying the same sentence in that scope; `plan.keep` stays, its text unchanged. A merge adds the closed memory's
   * quotes to the kept memory's `provenance`; forgetting the kept memory then forgets what was merged into it. The
   * sentence closed is not distilled again. Members are checked again first: if a member changed since the proposal
   * was written, the proposal becomes `stale` and the request returns 409 `proposal_closed`, as for any proposal no
   * longer open. A `conflict` or `promote` proposal returns 422: settle a conflict by correcting or forgetting one
   * side, or reject it. The same rights as `reject`. Returns 409 `space_busy` while a source is being written. To take
   * an approval back, undo the dream (`POST /v2/memory/dreams/{dream_id}/undo` says how long that is allowed). Only on
   * deployments with memory dreaming enabled; elsewhere 404. Needs `knowledge:write`; the `project` scope also needs
   * `memory:confirm`.
   * `POST /v2/memory/proposals/{proposal_id}/approve`
   */
  memoryProposalsApprove(input: { pathParams: NonNullable<Ops["MemoryProposals_approve"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryProposals_approve"]["parameters"]["header"]>; body?: NonNullable<Ops["MemoryProposals_approve"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemoryProposals_approve"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryProposals_approve, input, options) as Promise<Ops["MemoryProposals_approve"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Proposals of this Space, oldest first; `status` defaults to `open`, `dream_id` narrows to one dream. Needs
   * `knowledge:read` and a Space you can see; a proposal is listed only when you can see the source of every member,
   * and an `agent` proposal only for that Agent and the Space owner. Only on deployments with memory dreaming enabled;
   * elsewhere 404.
   * `GET /v2/spaces/{space_id}/memory/proposals`
   */
  memoryProposalsList(input: { pathParams: NonNullable<Ops["MemoryProposals_list"]["parameters"]["path"]>; query?: NonNullable<Ops["MemoryProposals_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["MemoryProposals_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryProposals_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryProposals_list, input, options) as Promise<Ops["MemoryProposals_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * One proposal. Needs `knowledge:read`; returns 404 for a proposal you cannot see, or one whose members' sources you
   * cannot all see. Only on deployments with memory dreaming enabled; elsewhere 404.
   * `GET /v2/memory/proposals/{proposal_id}`
   */
  memoryProposalsRead(input: { pathParams: NonNullable<Ops["MemoryProposals_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryProposals_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryProposals_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryProposals_read, input, options) as Promise<Ops["MemoryProposals_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Close the proposal without changing any memory; the same members are not proposed for the same change again. The
   * same rights as undoing a dream of its scope: for the `project` scope `knowledge:write`, `memory:confirm`, and
   * editor, not an Agent in `proposal` mode (403 `proposal_required`), and no `write_root` or `read_root` in the Space
   * (403 `outside_write_root`); for an `agent` scope only that Agent. A delegated grant returns 403. A proposal that
   * is no longer open returns 409 `proposal_closed`. Only on deployments with memory dreaming enabled; elsewhere 404.
   * `POST /v2/memory/proposals/{proposal_id}/reject`
   */
  memoryProposalsReject(input: { pathParams: NonNullable<Ops["MemoryProposals_reject"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryProposals_reject"]["parameters"]["header"]>; body?: NonNullable<Ops["MemoryProposals_reject"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemoryProposals_reject"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryProposals_reject, input, options) as Promise<Ops["MemoryProposals_reject"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Walk the relations between a Space's memories from the memories you name and get the subgraph back: the memories
   * reached and every relation between two of them. The rules are those of
   * `GET /v2/memories/{memory_id}/related`: no model, nothing stored, every hop checked for what you can read, and no
   * relation across Spaces or scopes. A walk that takes too long returns 504 `deadline_exceeded`: lower `depth` or
   * `max_nodes`. To start from a question, run `POST /v2/retrieval/search` with
   * `output: "memories"` and pass the ids. Needs `knowledge:read` and a Space you can see; a key with a
   * `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on deployments with memory linking enabled;
   * elsewhere 404.
   * `POST /v2/spaces/{space_id}/memory/graph`
   */
  memoryRelationsGraph(input: { pathParams: NonNullable<Ops["MemoryRelations_graph"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemoryRelations_graph"]["parameters"]["header"]>; body: NonNullable<Ops["MemoryRelations_graph"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemoryRelations_graph"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryRelations_graph, input, options) as Promise<Ops["MemoryRelations_graph"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The memories related to one memory: the value it replaced or was replaced by, what was merged into it, and what
   * rests on the same quote. No model is called and nothing is stored: a relation holds only while both memories are
   * ones you can read now, so editing, trashing, purging or forgetting a source removes it from the next answer, and
   * restoring the source brings it back. Every hop is checked like `GET /v2/memories/{memory_id}`; a memory you cannot
   * read is never returned, counted or walked through. Relations stay inside one Space and one scope. Candidates and
   * rejected memories have no relations, and neither do account memories or memories written as Entries: for those
   * `data` is empty. 404 `not_found` for a memory you cannot read. A console session may read related memories; it
   * counts against the plan's read rate and takes a retrieval slot. Needs `knowledge:read`; a key with a
   * `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on deployments with memory linking enabled;
   * elsewhere 404.
   * `GET /v2/memories/{memory_id}/related`
   */
  memoryRelationsRelated(input: { pathParams: NonNullable<Ops["MemoryRelations_related"]["parameters"]["path"]>; query?: NonNullable<Ops["MemoryRelations_related"]["parameters"]["query"]>; headers?: NonNullable<Ops["MemoryRelations_related"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemoryRelations_related"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemoryRelations_related, input, options) as Promise<Ops["MemoryRelations_related"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The Space's memory consolidation setting. Needs `knowledge:read` and a Space you can see. Only on deployments with
   * memory dreaming enabled; elsewhere 404.
   * `GET /v2/spaces/{space_id}/memory/settings`
   */
  memorySettingsRead(input: { pathParams: NonNullable<Ops["MemorySettings_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemorySettings_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["MemorySettings_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemorySettings_read, input, options) as Promise<Ops["MemorySettings_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Only the Space owner, with `knowledge:manage`; a delegated grant returns 403. `off` stops dreams for the Space and
   * undoes nothing already done. `dormancy` decides whether unused memories are only reported or marked dormant;
   * switching back to `report` leaves existing marks (undo the dream to clear them). `d4` decides whether a dream
   * compares memories with a model (`off`, the default, `shadow`, `propose`); `shadow` records judgments without
   * proposing anything, and switching to `propose` proposes from recorded judgments without asking the model again. An
   * empty body returns 422. Only on deployments with memory dreaming enabled; elsewhere 404.
   * `PATCH /v2/spaces/{space_id}/memory/settings`
   */
  memorySettingsUpdate(input: { pathParams: NonNullable<Ops["MemorySettings_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["MemorySettings_update"]["parameters"]["header"]>; body: NonNullable<Ops["MemorySettings_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["MemorySettings_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.MemorySettings_update, input, options) as Promise<Ops["MemorySettings_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Create a principal. An Agent has its own ACL, memory, and audit identity. Requires `tenant_admin`. An account holds at most `tenant_principals` of them (`GET /v2/limits`); one more returns 409 `tenant_limit_reached`. Needs no capability.
   * `POST /v2/principals`
   */
  principalsCreate(input: { headers?: NonNullable<Ops["Principals_create"]["parameters"]["header"]>; body: NonNullable<Ops["Principals_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Principals_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Principals_create, input, options) as Promise<Ops["Principals_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Principals of this tenant, ordered by id, removed ones included (`removed` is `true`). Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
   * `GET /v2/principals`
   */
  principalsList(input: { query?: NonNullable<Ops["Principals_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Principals_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Principals_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Principals_list, input, options) as Promise<Ops["Principals_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one principal. For a removed Agent it also names the Spaces the Agent still owns, to whoever can transfer them. Requires `tenant_admin` and a key without Space restrictions. An id this tenant does not have returns 404 `not_found`. Needs no capability.
   * `GET /v2/principals/{principal_id}`
   */
  principalsRead(input: { pathParams: NonNullable<Ops["Principals_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Principals_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Principals_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Principals_read, input, options) as Promise<Ops["Principals_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Remove an Agent: revoke its keys, take it out of every Space, and take its capabilities away, in one transaction.
   * What it wrote stays, and its record stays, marked `removed`, so that history still names it. Spaces it owns are
   * not deleted; the response counts them, `GET /v2/principals/{principal_id}` names them, and
   * `POST /v2/spaces/{space_id}/transfer` gives one to a person, its default Space included.
   *
   * Only an Agent or an end user can be removed here, by the same callers who may revoke its keys: a `tenant_admin`
   * under the account's ownership rules, or a management key. A person returns 403 `forbidden`. Repeating the request
   * is safe. Needs no capability.
   * `DELETE /v2/principals/{principal_id}`
   */
  principalsRemove(input: { pathParams: NonNullable<Ops["Principals_remove"]["parameters"]["path"]>; headers?: NonNullable<Ops["Principals_remove"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Principals_remove"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Principals_remove, input, options) as Promise<Ops["Principals_remove"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Replace a principal's capabilities with `grant_capabilities` (what is not in the list is taken away), set or clear its `display_name`, or both; at least one is required. A key restricted to Spaces cannot call this. The change is written to the audit log. In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
   * `PATCH /v2/principals/{principal_id}`
   */
  principalsUpdate(input: { pathParams: NonNullable<Ops["Principals_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Principals_update"]["parameters"]["header"]>; body: NonNullable<Ops["Principals_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Principals_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Principals_update, input, options) as Promise<Ops["Principals_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The profile of a Space: its standing memories about the person, grouped into sections. Nothing is generated and
   * no model is called: every line is one memory you can read, so a line changes when its memory does. Edit, trash,
   * purge or forget a source and the next read differs, with a new `etag`. To change a line use the memory endpoints
   * on its `id`. Only what holds now is listed: a value replaced by a newer one appears under `replaces`, and dormant
   * memories are left out. Statements of a sensitive category are listed, unlike in `MEMORY.md`. The profile describes the one person a Space is
   * about; a Space holding several people's conversations mixes them. With `Accept: text/markdown` the same lines
   * come back as Markdown with a reference table of memory ids, the text of the file
   * `/.mirabase/memory/PROFILE.md`. A console session may read the profile (not the file); it counts against the plan's
   * read rate. Needs `knowledge:read` and a Space you can see; a key with a `metadata_scope` gets 403
   * `scoped_key_route_unavailable`. Only on deployments with memory profiles enabled; elsewhere 404.
   * `GET /v2/spaces/{space_id}/profile`
   */
  profilesRead(input: { pathParams: NonNullable<Ops["Profiles_read"]["parameters"]["path"]>; query?: NonNullable<Ops["Profiles_read"]["parameters"]["query"]>; headers?: NonNullable<Ops["Profiles_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Profiles_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Profiles_read, input, options) as Promise<Ops["Profiles_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Write the proposed content as the file's new version, authored by the Agent. Reviewers only, and only inside their
   * `write_root`. If the file has changed since the proposal was made, or is in the trash, it returns 409
   * `proposal_conflict` with `current_version_id` and the proposal stays open, so the Agent must submit a new one. A
   * proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
   * `POST /v2/proposals/{proposal_id}/approve`
   */
  proposalsApprove(input: { pathParams: NonNullable<Ops["Proposals_approve"]["parameters"]["path"]>; headers?: NonNullable<Ops["Proposals_approve"]["parameters"]["header"]>; body?: NonNullable<Ops["Proposals_approve"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Proposals_approve"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_approve, input, options) as Promise<Ops["Proposals_approve"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Compare the proposed content with `base` (the default: the version the proposal was made from) or with the file's
   * `latest`, to see what is left after the file moved on. Same shape as an Entry's `diff`. A file in the trash
   * returns 404. Needs `knowledge:read`.
   * `GET /v2/proposals/{proposal_id}/diff`
   */
  proposalsDiff(input: { pathParams: NonNullable<Ops["Proposals_diff"]["parameters"]["path"]>; query?: NonNullable<Ops["Proposals_diff"]["parameters"]["query"]>; headers?: NonNullable<Ops["Proposals_diff"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Proposals_diff"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_diff, input, options) as Promise<Ops["Proposals_diff"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * List the proposals in this Space that you can see, oldest first. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/proposals`
   */
  proposalsList(input: { pathParams: NonNullable<Ops["Proposals_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Proposals_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Proposals_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Proposals_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_list, input, options) as Promise<Ops["Proposals_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one proposal. Only its author and the Space's reviewers can see it; for anyone else it returns 404 `not_found`. Needs `knowledge:read`.
   * `GET /v2/proposals/{proposal_id}`
   */
  proposalsRead(input: { pathParams: NonNullable<Ops["Proposals_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Proposals_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Proposals_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_read, input, options) as Promise<Ops["Proposals_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Close the proposal without changing the file. Reviewers only. A proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
   * `POST /v2/proposals/{proposal_id}/reject`
   */
  proposalsReject(input: { pathParams: NonNullable<Ops["Proposals_reject"]["parameters"]["path"]>; headers?: NonNullable<Ops["Proposals_reject"]["parameters"]["header"]>; body?: NonNullable<Ops["Proposals_reject"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Proposals_reject"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_reject, input, options) as Promise<Ops["Proposals_reject"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Close a proposal you authored. A proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
   * `POST /v2/proposals/{proposal_id}/withdraw`
   */
  proposalsWithdraw(input: { pathParams: NonNullable<Ops["Proposals_withdraw"]["parameters"]["path"]>; headers?: NonNullable<Ops["Proposals_withdraw"]["parameters"]["header"]>; body?: NonNullable<Ops["Proposals_withdraw"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Proposals_withdraw"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Proposals_withdraw, input, options) as Promise<Ops["Proposals_withdraw"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * One request log. 404 `not_found` once it is past the retention period. Requires `tenant_admin`, and a key without Space or metadata restrictions. Needs `knowledge:manage`.
   * `GET /v2/request-logs/{log_id}`
   */
  requestLogsGet(input: { pathParams: NonNullable<Ops["RequestLogs_get"]["parameters"]["path"]>; headers?: NonNullable<Ops["RequestLogs_get"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["RequestLogs_get"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.RequestLogs_get, input, options) as Promise<Ops["RequestLogs_get"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Recent API requests of the account, newest first: method, route, status, error code, latency, key, principal, request id, trace id and client. Metadata only. Kept for `retention_days` days (14 by default; the deployment can set 1 to 90). Requests appear within about a second. Responses with status 429 are logged once per key (or principal), route and minute; the rest are only counted. An account logs at most a set number of requests per UTC day (100,000 by default); requests past it are counted, not logged. Requires `tenant_admin`, and a key without Space or metadata restrictions. Needs `knowledge:manage`.
   * `GET /v2/request-logs`
   */
  requestLogsList(input: { query?: NonNullable<Ops["RequestLogs_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["RequestLogs_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["RequestLogs_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.RequestLogs_list, input, options) as Promise<Ops["RequestLogs_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * What a search, context or answer call recorded, by its `trace_id` or `pack_id`: what it returned, candidate counts, stage times and the routing decision. A search trace includes its query. Candidate counts cover only what the caller of that search could read. A `tenant_admin` with `knowledge:manage` reads every trace of the account and sees how long each stage took; anyone else reads only the traces of their own principal, without stage times, and another principal's trace is 404 `not_found`. A key with Space or metadata restrictions cannot read traces. Needs `knowledge:read`.
   * `GET /v2/retrieval/traces/{trace_id}`
   */
  requestLogsTrace(input: { pathParams: NonNullable<Ops["RequestLogs_trace"]["parameters"]["path"]>; headers?: NonNullable<Ops["RequestLogs_trace"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["RequestLogs_trace"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.RequestLogs_trace, input, options) as Promise<Ops["RequestLogs_trace"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Answer a question from the evidence `context` would pick, citing it as `[cN]`. Needs `knowledge:read` and `knowledge:answer`. The model is told when each passage was written and, when known, the date its content is from (`occurred_at`, else `stated_date`); for a question about the present state ("now", "currently", or the same in Chinese), passages on the same topic are ordered newest first. With `stream: true`, the 200 response is `text/event-stream`: `x-mirabase-sse-events` on this operation names the model of each event's `data`, and `stream` on the request describes the order. A generated client keeps the JSON type for the call without `stream`. Up to `answer_concurrency` answers (at `GET /v2/limits`, 3 by default) run at a time per principal, across all of its keys; another waits up to 10 seconds, then returns 429 `rate_limited` with `limit: "concurrency"`. 502 `model_failed` and 503 `answer_unavailable` are worth retrying later. 503 `answer_not_configured` means this deployment has no answer model, so a retry does not help: build the context and run your own model.
   * `POST /v2/retrieval/answer`
   */
  retrievalAnswer(input: { headers?: NonNullable<Ops["Retrieval_answer"]["parameters"]["header"]>; body: NonNullable<Ops["Retrieval_answer"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Retrieval_answer"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Retrieval_answer, input, options) as Promise<Ops["Retrieval_answer"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The service picks and budgets sources for a task. The result explains its choices in `route`. Shares the per-principal concurrency limit described on `search`. When the task asks for a sum, a count, an average, or the largest or smallest value over a table you can read, the service computes it over the whole table by fixed rules, without a model, for up to 3 tables. The result is an item of its own, placed first in its source and citing the table's Entry and version, and `route.rules_fired` includes `table_aggregate:computed`. The service computes only when it understands every word of the task and the table suits the calculation; otherwise it records `table_aggregate:not_computed:<reason>` and still returns the rows as evidence. Rows, cells, and time per request are capped, and past a cap nothing is computed. `answer` uses the same item. Needs `knowledge:read`.
   * `POST /v2/retrieval/context`
   */
  retrievalBuildContext(input: { headers?: NonNullable<Ops["Retrieval_buildContext"]["parameters"]["header"]>; body: NonNullable<Ops["Retrieval_buildContext"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Retrieval_buildContext"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Retrieval_buildContext, input, options) as Promise<Ops["Retrieval_buildContext"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Report which items of a pack were used. A citation that is not in the pack returns 422 `unknown_citation`. Needs `knowledge:read`.
   * `POST /v2/retrieval/context/{pack_id}/feedback`
   */
  retrievalContextFeedback(input: { pathParams: NonNullable<Ops["Retrieval_contextFeedback"]["parameters"]["path"]>; headers?: NonNullable<Ops["Retrieval_contextFeedback"]["parameters"]["header"]>; body: NonNullable<Ops["Retrieval_contextFeedback"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<void> {
    return this.send(operationMeta.Retrieval_contextFeedback, input, options) as Promise<void>;
  }

  /**
   * Search for `query` in the sources you choose. A write is searchable lexically on the next request. Besides the request rate, each principal has a limit on how many searches and context calls run at once (`retrieval_concurrency`, or `agent_retrieval_concurrency` for an Agent, at `GET /v2/limits`). A call over the limit waits on the server for a free slot, up to five seconds by default, and returns 429 `rate_limited` with `limit: "concurrency"` only when none frees up in that time; then retry after `Retry-After`. The account-wide total (`tenant_retrieval_concurrency`) does not queue: a call over it returns 429 at once. Needs `knowledge:read`.
   * `POST /v2/retrieval/search`
   */
  retrievalSearch(input: { headers?: NonNullable<Ops["Retrieval_search"]["parameters"]["header"]>; body: NonNullable<Ops["Retrieval_search"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Retrieval_search"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Retrieval_search, input, options) as Promise<Ops["Retrieval_search"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Take a snapshot of the whole Space. Needs `knowledge:write` and editor; an Agent's `write_mode` does not apply,
   * since nothing changes. Counts one write and no bytes. A Space holds at most 100 snapshots (409
   * `too_many_snapshots`) and a snapshot at most 10,000 files (409 `snapshot_too_large`, nothing is kept); a name in
   * use returns 409 `snapshot_name_taken`. A busy Space returns 409 `space_busy`.
   * `POST /v2/spaces/{space_id}/snapshots`
   */
  snapshotsCreate(input: { pathParams: NonNullable<Ops["Snapshots_create"]["parameters"]["path"]>; headers?: NonNullable<Ops["Snapshots_create"]["parameters"]["header"]>; body: NonNullable<Ops["Snapshots_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Snapshots_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Snapshots_create, input, options) as Promise<Ops["Snapshots_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Delete a snapshot. Only its creator or the Space owner can, with `knowledge:write`. The versions it pinned stay. A second delete returns 404 `snapshot_not_found`.
   * `DELETE /v2/snapshots/{snapshot_id}`
   */
  snapshotsDelete(input: { pathParams: NonNullable<Ops["Snapshots_delete"]["parameters"]["path"]>; headers?: NonNullable<Ops["Snapshots_delete"]["parameters"]["header"]> }, options?: RequestOptions): Promise<void> {
    return this.send(operationMeta.Snapshots_delete, input, options) as Promise<void>;
  }

  /**
   * List the snapshots of a Space, newest first. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/snapshots`
   */
  snapshotsList(input: { pathParams: NonNullable<Ops["Snapshots_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Snapshots_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Snapshots_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Snapshots_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Snapshots_list, input, options) as Promise<Ops["Snapshots_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one snapshot's record. To read the files it holds, pass `snapshot=<id>` to `tree`, `files`, and `files/content-url`. Needs `knowledge:read`.
   * `GET /v2/snapshots/{snapshot_id}`
   */
  snapshotsRead(input: { pathParams: NonNullable<Ops["Snapshots_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Snapshots_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Snapshots_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Snapshots_read, input, options) as Promise<Ops["Snapshots_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Create a Space. An account holds at most `tenant_spaces` Spaces (`GET /v2/limits`); exceeding the limit returns 409 `tenant_limit_reached`, and deleting a Space frees its slot. Use one Space per end user or per project to keep their data apart. Needs `knowledge:manage`.
   * `POST /v2/spaces`
   */
  spacesCreate(input: { headers?: NonNullable<Ops["Spaces_create"]["parameters"]["header"]>; body: NonNullable<Ops["Spaces_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Spaces_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_create, input, options) as Promise<Ops["Spaces_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Delete a Space and everything in it: files with all their versions, ingested Entries, memories, branches,
   * snapshots, webhooks, and memberships. It cannot be undone. Only the Space owner can, with `knowledge:manage`, or a
   * management key made without `agent_use`; the management key must repeat the Space's name in `confirm_name`.
   *
   * The Space is removed immediately: it disappears from every read, stops counting toward `tenant_spaces`, and its
   * storage is deducted from the account's total. The content itself is erased in the background, each Entry in the
   * same way as `POST /v2/entries/{id}/purge`; `entries` reports how many Entries were in the Space.
   *
   * Deleting the default Space returns 409 `default_space_protected`. While a job (a tree job, an export, an import,
   * or a merge) is queued or running in the Space, the request returns 409 `job_in_flight` with its `job_id`; wait for
   * the job to finish. With `Idempotency-Key`, repeating the request returns the first response; without it, a second
   * delete returns 404 `not_found`.
   * `DELETE /v2/spaces/{space_id}`
   */
  spacesDelete(input: { pathParams: NonNullable<Ops["Spaces_delete"]["parameters"]["path"]>; query?: NonNullable<Ops["Spaces_delete"]["parameters"]["query"]>; headers?: NonNullable<Ops["Spaces_delete"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Spaces_delete"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_delete, input, options) as Promise<Ops["Spaces_delete"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return the Space that carries your own id for it, creating it when there is none. The path must be
   * `ext:<external_id>`, such as `PUT /v2/spaces/ext:user-42`; any other value returns 422. One call before the first
   * write for a new end user is enough: there is no need to create, catch 409, and look up.
   *
   * When a Space you can see has that `external_id`, returns 200 with the Space and ignores the request body; this
   * requires `knowledge:read`. When none has it, creates the Space and returns 201; this requires `knowledge:manage`
   * and counts toward `tenant_spaces`, like `POST /v2/spaces`. Two concurrent calls create one Space and both receive
   * it. If a Space you cannot see holds the id, returns 409 `space_external_id_taken`. The body is optional. Sending
   * the request again is safe.
   * `PUT /v2/spaces/{space_id}`
   */
  spacesEnsure(input: { pathParams: NonNullable<Ops["Spaces_ensure"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_ensure"]["parameters"]["header"]>; body?: NonNullable<Ops["Spaces_ensure"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Spaces_ensure"]["responses"][200]["content"]["application/json"] | Ops["Spaces_ensure"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_ensure, input, options) as Promise<Ops["Spaces_ensure"]["responses"][200]["content"]["application/json"] | Ops["Spaces_ensure"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Spaces the caller can see, ordered by id, descending. Needs `knowledge:read`. Each Space includes the caller's own `write_root` and `read_root` when they are set. With `external_id` the page holds the one Space with that id, or nothing when there is none or the caller cannot see it.
   * `GET /v2/spaces`
   */
  spacesList(input: { query?: NonNullable<Ops["Spaces_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Spaces_list"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Spaces_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_list, input, options) as Promise<Ops["Spaces_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Members of a Space with their role, `write_mode`, `write_root`, and `read_root`, ordered by principal id. Needs `knowledge:read` and a Space the caller can see. A caller limited to a `read_root` does not see other members' roots that lie outside it.
   * `GET /v2/spaces/{space_id}/members`
   */
  spacesListMembers(input: { pathParams: NonNullable<Ops["Spaces_listMembers"]["parameters"]["path"]>; query?: NonNullable<Ops["Spaces_listMembers"]["parameters"]["query"]>; headers?: NonNullable<Ops["Spaces_listMembers"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Spaces_listMembers"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_listMembers, input, options) as Promise<Ops["Spaces_listMembers"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Processing progress of a Space: how many Entries are queued, being processed, searchable, ready and failed, the
   * rate at which they become searchable, and an estimate of when the rest will be. Poll this during a bulk import
   * instead of reading every Entry. Counts only Entries the caller can see. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/processing`
   */
  spacesProcessing(input: { pathParams: NonNullable<Ops["Spaces_processing"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_processing"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Spaces_processing"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_processing, input, options) as Promise<Ops["Spaces_processing"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one Space. Returns 404 `not_found` if the Space does not exist or the caller cannot see it. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}`
   */
  spacesRead(input: { pathParams: NonNullable<Ops["Spaces_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Spaces_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_read, input, options) as Promise<Ops["Spaces_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Remove a member. Only the Space owner can remove a member. Removing a principal who is not a member returns 404 `not_found`. The owner's own membership cannot be removed: that returns 409 `owner_membership_immutable`. Needs `knowledge:manage`.
   * `DELETE /v2/spaces/{space_id}/members/{principal_id}`
   */
  spacesRemoveMember(input: { pathParams: NonNullable<Ops["Spaces_removeMember"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_removeMember"]["parameters"]["header"]> }, options?: RequestOptions): Promise<void> {
    return this.send(operationMeta.Spaces_removeMember, input, options) as Promise<void>;
  }

  /**
   * Grant a Space role, write mode, write root, and read root. Only the Space owner can set members; changing the owner's own membership returns 409 `owner_membership_immutable`. Needs `knowledge:manage`.
   * `PUT /v2/spaces/{space_id}/members/{principal_id}`
   */
  spacesSetMember(input: { pathParams: NonNullable<Ops["Spaces_setMember"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_setMember"]["parameters"]["header"]>; body: NonNullable<Ops["Spaces_setMember"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Spaces_setMember"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_setMember, input, options) as Promise<Ops["Spaces_setMember"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Give a Space to another person of the account. The new owner gets the owner's rights at once and the previous
   * owner leaves the Space: add them again with `PUT /v2/spaces/{space_id}/members/{principal_id}` if they still need
   * it. Content does not change.
   *
   * The Space owner can transfer it, and so can the account Owner in person or a management key for a shared Space.
   * A default Space returns 409 `default_space_protected`, except that of a removed Agent: the account Owner in person
   * can transfer it, and a management key when the Owner created the Agent. A person who has no Space of their own yet returns 409
   * `personal_space_required`, because this one would become their default Space. Transferring to the current owner changes nothing. Needs
   * `knowledge:manage`, except with a management key.
   * `POST /v2/spaces/{space_id}/transfer`
   */
  spacesTransfer(input: { pathParams: NonNullable<Ops["Spaces_transfer"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_transfer"]["parameters"]["header"]>; body: NonNullable<Ops["Spaces_transfer"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Spaces_transfer"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_transfer, input, options) as Promise<Ops["Spaces_transfer"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Change a Space's name, description, `external_id`, extraction settings (`extraction`: standing instructions for memory extraction and the Space's own fact types; owner only, 403 `forbidden` otherwise), or `require_if_match_for_agents` (owner only); send at least one, and pass `null` to clear `description`, `external_id` or `extraction`. An `external_id` already in use returns 409 `space_external_id_taken`. Needs `knowledge:manage` and, except with a management key, the owner or editor role; a member with a `write_root` or `read_root` cannot change any of these (403 `outside_write_root`). The change is written to the audit log.
   * `PATCH /v2/spaces/{space_id}`
   */
  spacesUpdate(input: { pathParams: NonNullable<Ops["Spaces_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Spaces_update"]["parameters"]["header"]>; body: NonNullable<Ops["Spaces_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Spaces_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Spaces_update, input, options) as Promise<Ops["Spaces_update"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Record how a task was done, from a structured trace. The steps are derived without a model and the same trace
   * always gives the same steps: failed calls, edits that a later `git checkout --`, `git restore` or `rm` reverted, and
   * earlier runs of a command that ran again later are removed as dead ends, and reads after the verify run are dropped.
   * Each step has preconditions (files that must exist, files written before it) and postconditions (files written, the
   * exit code). The record is written as `/.mirabase/tasks/<yyyy-mm>/<task_id>.md`, an ordinary versioned file: read,
   * list, diff, trash and purge it with the file endpoints. A member with a `write_root` (or only a `read_root`) in the
   * Space gets the record inside that directory, at `<root>/.mirabase/tasks/<yyyy-mm>/<task_id>.md`; `path` in the
   * response is where it is. Who can read a record follows from its path, as for any file. Files below a
   * `.mirabase/tasks/` directory are not used as knowledge by `POST /v2/retrieval/context` and are not distilled into
   * memories; search still finds them. Touched files are matched to the Space file under `project_root` and recorded
   * with their version when you can read them. Only the fields of the request are accepted (anything else is 422);
   * never send file contents or tool output. Secrets in the prompt, commands and paths are redacted before anything is
   * stored. The write follows the rules of `PUT /v2/spaces/{space_id}/files` at that path, including `write_root`
   * (403 `outside_write_root`), quotas and 409 `space_busy`; a key with a `metadata_scope` gets 403
   * `scoped_key_route_unavailable`. A record is at most 262,144 bytes (413 `payload_too_large`: send fewer or shorter
   * tool calls). A key writes at most 200 records an hour; beyond that, 429 `rate_limited` with `limit: task_records`
   * and `Retry-After`. With `Idempotency-Key`, a retry returns the same record. Needs `knowledge:write`. Only on
   * deployments with task records enabled; elsewhere 404.
   * `POST /v2/spaces/{space_id}/tasks`
   */
  tasksRecordTask(input: { pathParams: NonNullable<Ops["Tasks_recordTask"]["parameters"]["path"]>; headers?: NonNullable<Ops["Tasks_recordTask"]["parameters"]["header"]>; body: NonNullable<Ops["Tasks_recordTask"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Tasks_recordTask"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Tasks_recordTask, input, options) as Promise<Ops["Tasks_recordTask"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * A signed URL for an export's archive. Only whoever started the export and the Space owner can get it. An export
   * still running returns 409 `artifact_not_ready`; one that failed, expired after 7 days, or was invalidated by a
   * purge returns 410 `artifact_expired`. Any other job returns 404. Needs `knowledge:read`.
   * `GET /v2/jobs/{job_id}/content-url`
   */
  transfersArchiveUrl(input: { pathParams: NonNullable<Ops["Transfers_archiveUrl"]["parameters"]["path"]>; query?: NonNullable<Ops["Transfers_archiveUrl"]["parameters"]["query"]>; headers?: NonNullable<Ops["Transfers_archiveUrl"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Transfers_archiveUrl"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Transfers_archiveUrl, input, options) as Promise<Ops["Transfers_archiveUrl"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Export the Space's files as a tar archive, always as a job: returns 202 with `job_id` and `Location`. Needs
   * `knowledge:read` and a Space you can see; a member with a `read_root` exports only what is under it, and a `path`
   * outside it returns 404. The file list is fixed when the job starts, so the archive is consistent at that moment;
   * with `snapshot`, at the snapshot's. The archive holds `manifest.json` (`format: "mirabase-export/1"`, each file's
   * `path`, `entry_id`, `version_id`, `size_bytes`, `media_type`, `sha256`), then each file at `files/<path>`. Only
   * files are exported: content without a path, memories, and version history are not. An export over 10,000 files or
   * the deployment's byte limit returns 409 `export_too_large` (export one `path` at a time). A Space runs at most 4
   * exports at a time, counted apart from jobs that change the tree (429 `too_many_jobs`). Download with
   * `GET /v2/jobs/{job_id}/content-url` for 7 days; purging any file in the Space makes its exports unavailable (410
   * `artifact_expired`, or the running job fails with `export_invalidated`), and so does setting or changing the
   * `read_root` of the member who started the export. The body can be left out: that exports the whole Space, the same
   * as `{}`.
   * `POST /v2/spaces/{space_id}/exports`
   */
  transfersCreateExport(input: { pathParams: NonNullable<Ops["Transfers_createExport"]["parameters"]["path"]>; headers?: NonNullable<Ops["Transfers_createExport"]["parameters"]["header"]>; body?: NonNullable<Ops["Transfers_createExport"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Transfers_createExport"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Transfers_createExport, input, options) as Promise<Ops["Transfers_createExport"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
   *
   * Planned: copy this Space into a new Space you own. Until then, take a snapshot, export it with `snapshot`, create
   * a Space, and import the archive there.
   * `POST /v2/spaces/{space_id}/forks`
   */
  transfersCreateFork(input: { pathParams: NonNullable<Ops["Transfers_createFork"]["parameters"]["path"]>; headers?: NonNullable<Ops["Transfers_createFork"]["parameters"]["header"]>; body: NonNullable<Ops["Transfers_createFork"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Transfers_createFork"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Transfers_createFork, input, options) as Promise<Ops["Transfers_createFork"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Import a tar or gzip-compressed tar archive into this Space, always as a job: returns 202 with `job_id` and
   * `Location`. Needs `knowledge:write`, `knowledge:read`, editor, and a target directory inside your `write_root`. An
   * archive exported by this API imports its `files/` members under `path` with their recorded media types from
   * `manifest.json`, so export and import round-trip; any other archive imports every member under `path`, with the
   * media type inferred from the file name. Each file is written like `PUT .../files`: the same path rules, write
   * roots, `write_mode`, quotas, and change events, and the same bytes make no new version. A member that cannot be
   * written (bad or reserved path, a link or special file, over 16 MiB, a conflict, an Agent in `proposal` mode
   * changing a file it does not own) counts in `result.failed` and the job goes on; `result.failures` gives the first
   * 100 by member index and error code, never by path. The job is not atomic: it commits 200 members at a time, and a
   * quota running out stops it with what was already imported kept. A non-tar archive returns 422
   * `unsupported_archive`; an archive over the deployment's size limit or over 10,000 members returns 413
   * `archive_too_large`.
   * `POST /v2/spaces/{space_id}/imports`
   */
  transfersCreateImport(input: { pathParams: NonNullable<Ops["Transfers_createImport"]["parameters"]["path"]>; headers?: NonNullable<Ops["Transfers_createImport"]["parameters"]["header"]>; body: NonNullable<Ops["Transfers_createImport"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Transfers_createImport"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Transfers_createImport, input, options) as Promise<Ops["Transfers_createImport"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Erase what is in this Space's trash: the same as `POST /v2/entries/{id}/purge` for each trashed Entry you can see, so it needs `knowledge:manage` and the Space owner role, cannot be undone, covers the Space's branches too, and frees storage quota immediately. At most 100 Entries a call; `has_more` says to call again, and calling again is always safe. `delete_batch_id` erases only what one delete removed. List the trash first with `GET /v2/entries?trashed=true`.
   * `POST /v2/spaces/{space_id}/trash/purge`
   */
  trashPurge(input: { pathParams: NonNullable<Ops["Trash_purge"]["parameters"]["path"]>; headers?: NonNullable<Ops["Trash_purge"]["parameters"]["header"]>; body?: NonNullable<Ops["Trash_purge"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Trash_purge"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Trash_purge, input, options) as Promise<Ops["Trash_purge"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * List a directory, or return one file. A member with a `read_root` only sees that directory and what is under it:
   * any other path, including `/` and the directories above the root, returns 404 `not_found`.
   * `GET /v2/spaces/{space_id}` shows your `read_root`.
   *
   * With `snapshot` the listing is the snapshot's: directories are the ones its files were in, `changes_cursor` is the
   * snapshot's, and a page cursor from one kind of listing does not work in the other.
   *
   * With `as_of` the listing is the tree as it was at that moment, rebuilt from the Space's change history (kept for
   * 90 days; an earlier moment returns 422 `as_of_out_of_range`): files with the version they had then, and the
   * directories they were in (an empty directory leaves no trace). Files that are in the trash or purged now are not
   * listed. `as_of.complete` is false when a file that existed then cannot be placed (`unresolved_entries`).
   * `changes_cursor` is the change feed's position at that moment. A Space with too much recent history returns 422
   * `as_of_history_too_large`. Needs `knowledge:read`.
   * `GET /v2/spaces/{space_id}/tree`
   */
  treeList(input: { pathParams: NonNullable<Ops["Tree_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Tree_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Tree_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Tree_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Tree_list, input, options) as Promise<Ops["Tree_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Create directories and move, copy, delete, and restore paths in one request: 1 to 200 operations, applied in
   * order, all of them or none. One request deletes, restores, or copies at most 200 nodes and moves at most 1000;
   * larger subtrees return 409 `subtree_too_large`. With `Prefer: respond-async`, a request of one `move`, `copy`,
   * recursive `delete`, or `restore` by `delete_batch_id` over the limit runs as a job instead, up to 10,000 nodes,
   * and returns 202 with `job_id`, `Location`, and `Preference-Applied: respond-async`. Everything that can be checked
   * up front is checked before the job exists; each chunk checks permissions again, so revoking a key or a membership
   * stops the job. A job `move` is one transaction; `delete`, `restore`, and `copy` run in chunks of 200 nodes and are
   * not atomic. A Space runs at most 4 jobs that change the tree at a time, and 4 exports on top of those; the next
   * returns 429 `too_many_jobs`. `copy` returns the new Entries in `copies`. A member with a `write_root` can only
   * change nodes under it (403 `outside_write_root`); deleting a directory that is, or contains, any member's
   * `write_root` returns 409 `directory_is_write_root`, for the Space owner too. A member with a `read_root` gets 404
   * for a `from` or `path` outside it and 403 `outside_write_root` for a target outside its write root, whether or not
   * something is there; deleting a directory that is, or contains, a member's `read_root` returns 409
   * `directory_is_read_root`. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/tree/operations`
   */
  treeOperations(input: { pathParams: NonNullable<Ops["Tree_operations"]["parameters"]["path"]>; query?: NonNullable<Ops["Tree_operations"]["parameters"]["query"]>; headers?: NonNullable<Ops["Tree_operations"]["parameters"]["header"]>; body: NonNullable<Ops["Tree_operations"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Tree_operations"]["responses"][200]["content"]["application/json"] | Ops["Tree_operations"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Tree_operations, input, options) as Promise<Ops["Tree_operations"]["responses"][200]["content"]["application/json"] | Ops["Tree_operations"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Discard the uploaded parts. Aborting an aborted upload again returns 204; aborting a completed upload returns 409 `upload_not_open`. Needs `knowledge:write`.
   * `POST /v2/uploads/{upload_id}/abort`
   */
  uploadsAbort(input: { pathParams: NonNullable<Ops["Uploads_abort"]["parameters"]["path"]>; headers?: NonNullable<Ops["Uploads_abort"]["parameters"]["header"]> }, options?: RequestOptions): Promise<void> {
    return this.send(operationMeta.Uploads_abort, input, options) as Promise<void>;
  }

  /**
   * Join the parts and write the file at its path, the same as `PUT /v2/spaces/{space_id}/files`. Identical content returns `version_created: false`. Completing again returns the same version or the same proposal. An aborted upload returns 409 `upload_not_open`, and one past its `expires_at` returns 422 `upload_expired`: start a new upload. A stored object whose size or media type differs from what the upload declared returns 422 `upload_size_mismatch` or 415 `upload_media_type_mismatch`, and bytes that do not hash to `checksum_sha256` return 422 `validation_error`. Needs `knowledge:write`.
   * `POST /v2/uploads/{upload_id}/complete`
   */
  uploadsComplete(input: { pathParams: NonNullable<Ops["Uploads_complete"]["parameters"]["path"]>; headers?: NonNullable<Ops["Uploads_complete"]["parameters"]["header"]>; body: NonNullable<Ops["Uploads_complete"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Uploads_complete"]["responses"][200]["content"]["application/json"] | Ops["Uploads_complete"]["responses"][202]["content"]["application/json"]> {
    return this.send(operationMeta.Uploads_complete, input, options) as Promise<Ops["Uploads_complete"]["responses"][200]["content"]["application/json"] | Ops["Uploads_complete"]["responses"][202]["content"]["application/json"]>;
  }

  /**
   * Start a multipart upload. Get part URLs from `POST /v2/uploads/{upload_id}/parts`, `PUT` each part, then call `POST /v2/uploads/{upload_id}/complete`. The same `Idempotency-Key` returns the same upload. With `branch`, completing the upload writes to that branch. Needs `knowledge:write`.
   * `POST /v2/spaces/{space_id}/uploads`
   */
  uploadsCreate(input: { pathParams: NonNullable<Ops["Uploads_create"]["parameters"]["path"]>; query?: NonNullable<Ops["Uploads_create"]["parameters"]["query"]>; headers?: NonNullable<Ops["Uploads_create"]["parameters"]["header"]>; body: NonNullable<Ops["Uploads_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Uploads_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Uploads_create, input, options) as Promise<Ops["Uploads_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Get signed URLs for up to 128 parts of an upload, good for five minutes. `PUT` each part to its URL with the returned `required_headers` and keep the `ETag`. Parts already received are left out, so calling it again resumes. An upload that is completed or aborted returns 409 `upload_not_open`, and one past its `expires_at` returns 422 `upload_expired`: start a new upload. Needs `knowledge:write`.
   * `POST /v2/uploads/{upload_id}/parts`
   */
  uploadsParts(input: { pathParams: NonNullable<Ops["Uploads_parts"]["parameters"]["path"]>; headers?: NonNullable<Ops["Uploads_parts"]["parameters"]["header"]>; body: NonNullable<Ops["Uploads_parts"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Uploads_parts"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Uploads_parts, input, options) as Promise<Ops["Uploads_parts"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The limits that apply to this account: this deployment's figures, lowered to the plan's where the plan sets one (`plan`). `tenant_requests_per_minute_*` and `tenant_retrieval_concurrency` are the account-wide totals on top of each key's own figures. Over a stored quota the API returns 429 `quota_exceeded` with `quota` naming it. Needs no capability: any valid key can read them.
   * `GET /v2/limits`
   */
  usageLimits(input: { headers?: NonNullable<Ops["Usage_limits"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Usage_limits"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Usage_limits, input, options) as Promise<Ops["Usage_limits"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Your account's processing queue: how many jobs wait and run, whether processing is paused, the oldest wait, an estimate of how long the due jobs need, and the limit on queued jobs that make content searchable, past which writes get 429 `ingest_backlog`. Requires `tenant_admin` and a key without Space or metadata restrictions (403 `forbidden` otherwise). Needs `knowledge:read`.
   * `GET /v2/queue`
   */
  usageQueue(input: { headers?: NonNullable<Ops["Usage_queue"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Usage_queue"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Usage_queue, input, options) as Promise<Ops["Usage_queue"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Metered usage per visible Space, ordered by Space id, then metric. A `tenant_admin` key without Space restrictions also gets `tenant_totals` on the first page. Needs `knowledge:read`.
   * `GET /v2/usage`
   */
  usageUsage(input: { query?: NonNullable<Ops["Usage_usage"]["parameters"]["query"]>; headers?: NonNullable<Ops["Usage_usage"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Usage_usage"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Usage_usage, input, options) as Promise<Ops["Usage_usage"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Usage of the last 30 days, grouped by day, by API key or by operation: requests and the service's model usage
   * (calls, tokens, audio seconds, images, pages). Counts only, no prices. A `tenant_admin` key without Space or
   * metadata restrictions reads the whole account. Any other key reads only its own usage: its rows, and with
   * `group_by=key` a single row. A key limited to a metadata scope gets 403 `scoped_key_route_unavailable`, as on
   * `GET /v2/usage`. A cursor belongs to the `group_by` it was issued for (422 `validation_error` otherwise). Figures
   * can trail a request by a few seconds. Needs `knowledge:read`.
   * `GET /v2/usage/history`
   */
  usageUsageHistory(input: { query?: NonNullable<Ops["Usage_usageHistory"]["parameters"]["query"]>; headers?: NonNullable<Ops["Usage_usageHistory"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["Usage_usageHistory"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Usage_usageHistory, input, options) as Promise<Ops["Usage_usageHistory"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The same figures as `GET /v2/usage/history` as one CSV file (RFC 4180, UTF-8, a header line, every row of the
   * window, not paginated). The first column is `day`, `api_key_id` or `operation`; the others carry the names of
   * the JSON fields, and `group_by=operation` has no request columns. The same rule decides whose usage a caller
   * reads. Needs `knowledge:read`.
   * `GET /v2/usage/history/export`
   */
  usageUsageHistoryExport(input: { query?: NonNullable<Ops["Usage_usageHistoryExport"]["parameters"]["query"]>; headers?: NonNullable<Ops["Usage_usageHistoryExport"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.Usage_usageHistoryExport, input, options) as Promise<string>;
  }

  /**
   * Marks one alert as read. 404 for an alert this account does not have.
   * `POST /v2/billing/alerts/{alert_id}/acknowledge`
   */
  usageControlAcknowledge(input: { pathParams: NonNullable<Ops["UsageControl_acknowledge"]["parameters"]["path"]>; headers?: NonNullable<Ops["UsageControl_acknowledge"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["UsageControl_acknowledge"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_acknowledge, input, options) as Promise<Ops["UsageControl_acknowledge"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Marks every alert as read.
   * `POST /v2/billing/alerts/acknowledge`
   */
  usageControlAcknowledgeAll(input: { headers?: NonNullable<Ops["UsageControl_acknowledgeAll"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["UsageControl_acknowledgeAll"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_acknowledgeAll, input, options) as Promise<Ops["UsageControl_acknowledgeAll"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The account's billing alerts, newest first, and how many are not acknowledged. `unacknowledged=true` lists only those.
   * `GET /v2/billing/alerts`
   */
  usageControlAlerts(input: { query?: NonNullable<Ops["UsageControl_alerts"]["parameters"]["query"]>; headers?: NonNullable<Ops["UsageControl_alerts"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["UsageControl_alerts"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_alerts, input, options) as Promise<Ops["UsageControl_alerts"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The monthly budget, alert thresholds, low-balance threshold, email switch and alert webhook, with this month's usage.
   * 409 `billing_not_applicable` for an account that is not on prepaid tokens.
   * `GET /v2/billing/controls`
   */
  usageControlControls(input: { headers?: NonNullable<Ops["UsageControl_controls"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["UsageControl_controls"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_controls, input, options) as Promise<Ops["UsageControl_controls"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * The same rows as CSV, at most 50,000 (422 beyond: narrow the range or the grouping).
   * `GET /v2/billing/usage/export`
   */
  usageControlExportUsage(input: { query?: NonNullable<Ops["UsageControl_exportUsage"]["parameters"]["query"]>; headers?: NonNullable<Ops["UsageControl_exportUsage"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<string> {
    return this.send(operationMeta.UsageControl_exportUsage, input, options) as Promise<string>;
  }

  /**
   * Every price the service charges by, in tokens, and the categories of the usage breakdown. Needs no credentials;
   * cacheable for five minutes. Estimate a request before sending it, or reconcile the ledger after.
   * `GET /v2/billing/prices`
   */
  usageControlPrices(options?: RequestOptions): Promise<Ops["UsageControl_prices"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_prices, {}, options) as Promise<Ops["UsageControl_prices"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Tokens charged by day, API key, Space, category and operation (any combination, `group_by`), with filters, for up
   * to 366 days. Rows are sorted by the grouping fields; `limit` is 1 to 1000 (default 100). The figures are the
   * ledger's: they add up exactly to its usage entries.
   * `GET /v2/billing/usage`
   */
  usageControlUsage(input: { query?: NonNullable<Ops["UsageControl_usage"]["parameters"]["query"]>; headers?: NonNullable<Ops["UsageControl_usage"]["parameters"]["header"]> } = {}, options?: RequestOptions): Promise<Ops["UsageControl_usage"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.UsageControl_usage, input, options) as Promise<Ops["UsageControl_usage"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return the processing status of up to 100 versions in one call, one result per id in the order sent. A version you cannot see is reported as `not_found`, the same as one that does not exist. Counted as a read and never charged. Needs `knowledge:read`.
   * `POST /v2/versions/batch-status`
   */
  versionsBatchStatus(input: { headers?: NonNullable<Ops["Versions_batchStatus"]["parameters"]["header"]>; body: NonNullable<Ops["Versions_batchStatus"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Versions_batchStatus"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Versions_batchStatus, input, options) as Promise<Ops["Versions_batchStatus"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Return the processing status of one version: whether search finds it (`searchable`), whether every later step has ended (`processed`), and how. A version you cannot see returns 404 `not_found`, the same as one that does not exist. Poll it with backoff until `terminal` is true, or send `Prefer: wait` on the write. Reading it is never charged. Needs `knowledge:read`.
   * `GET /v2/versions/{version_id}/status`
   */
  versionsStatus(input: { pathParams: NonNullable<Ops["Versions_status"]["parameters"]["path"]>; headers?: NonNullable<Ops["Versions_status"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Versions_status"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Versions_status, input, options) as Promise<Ops["Versions_status"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Subscribe to this Space's changes. Needs `knowledge:manage`, `knowledge:read` (deliveries carry content and run as
   * this credential), and ownership of the Space. A Space holds at most 10 webhooks (returns 409 `too_many_webhooks`).
   * An invalid URL returns 422 `invalid_webhook_url`. Returns 503 `webhooks_unavailable` when this deployment has no
   * webhook encryption key. The signing secret is returned in this response only; if you lose it, call
   * `rotate-secret`.
   * `POST /v2/spaces/{space_id}/webhooks`
   */
  webhooksCreate(input: { pathParams: NonNullable<Ops["Webhooks_create"]["parameters"]["path"]>; headers?: NonNullable<Ops["Webhooks_create"]["parameters"]["header"]>; body: NonNullable<Ops["Webhooks_create"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Webhooks_create"]["responses"][201]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_create, input, options) as Promise<Ops["Webhooks_create"]["responses"][201]["content"]["application/json"]>;
  }

  /**
   * Delete a webhook. Stops deliveries and drops the delivery log. Works without an encryption key. A second delete returns 404 `webhook_not_found`. Needs `knowledge:manage` and ownership of the webhook's Space.
   * `DELETE /v2/webhooks/{webhook_id}`
   */
  webhooksDelete(input: { pathParams: NonNullable<Ops["Webhooks_delete"]["parameters"]["path"]>; headers?: NonNullable<Ops["Webhooks_delete"]["parameters"]["header"]> }, options?: RequestOptions): Promise<void> {
    return this.send(operationMeta.Webhooks_delete, input, options) as Promise<void>;
  }

  /**
   * Returns delivery attempts from the last 30 days, newest first. Needs `knowledge:manage` and ownership of the webhook's Space.
   * `GET /v2/webhooks/{webhook_id}/deliveries`
   */
  webhooksDeliveries(input: { pathParams: NonNullable<Ops["Webhooks_deliveries"]["parameters"]["path"]>; query?: NonNullable<Ops["Webhooks_deliveries"]["parameters"]["query"]>; headers?: NonNullable<Ops["Webhooks_deliveries"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Webhooks_deliveries"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_deliveries, input, options) as Promise<Ops["Webhooks_deliveries"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * List this Space's webhooks, newest first. Needs `knowledge:manage` and ownership of the Space.
   * `GET /v2/spaces/{space_id}/webhooks`
   */
  webhooksList(input: { pathParams: NonNullable<Ops["Webhooks_list"]["parameters"]["path"]>; query?: NonNullable<Ops["Webhooks_list"]["parameters"]["query"]>; headers?: NonNullable<Ops["Webhooks_list"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Webhooks_list"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_list, input, options) as Promise<Ops["Webhooks_list"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Read one webhook, without its signing secret. Needs `knowledge:manage` and ownership of the webhook's Space.
   * `GET /v2/webhooks/{webhook_id}`
   */
  webhooksRead(input: { pathParams: NonNullable<Ops["Webhooks_read"]["parameters"]["path"]>; headers?: NonNullable<Ops["Webhooks_read"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Webhooks_read"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_read, input, options) as Promise<Ops["Webhooks_read"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Replace a webhook's signing secret. The response carries the new secret, effective at once with no overlap. Needs `knowledge:manage` and ownership of the webhook's Space.
   * `POST /v2/webhooks/{webhook_id}/rotate-secret`
   */
  webhooksRotateSecret(input: { pathParams: NonNullable<Ops["Webhooks_rotateSecret"]["parameters"]["path"]>; headers?: NonNullable<Ops["Webhooks_rotateSecret"]["parameters"]["header"]> }, options?: RequestOptions): Promise<Ops["Webhooks_rotateSecret"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_rotateSecret, input, options) as Promise<Ops["Webhooks_rotateSecret"]["responses"][200]["content"]["application/json"]>;
  }

  /**
   * Change a webhook's URL, event kinds, description, or status, or skip what it has not delivered yet with
   * `reset_cursor`. Send at least one field. Needs `knowledge:manage` and ownership of the webhook's Space; `url`,
   * `ops`, `reset_cursor` and `status: active` also need `knowledge:read`. Returns 503 `webhooks_unavailable` without
   * an encryption key.
   * `PATCH /v2/webhooks/{webhook_id}`
   */
  webhooksUpdate(input: { pathParams: NonNullable<Ops["Webhooks_update"]["parameters"]["path"]>; headers?: NonNullable<Ops["Webhooks_update"]["parameters"]["header"]>; body: NonNullable<Ops["Webhooks_update"]["requestBody"]> extends { content: { "application/json": infer B } } ? B : never }, options?: RequestOptions): Promise<Ops["Webhooks_update"]["responses"][200]["content"]["application/json"]> {
    return this.send(operationMeta.Webhooks_update, input, options) as Promise<Ops["Webhooks_update"]["responses"][200]["content"]["application/json"]>;
  }
}
