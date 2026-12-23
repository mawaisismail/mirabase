# Generated: do not edit. Regenerate with pnpm -C sdk codegen
# spec sha256 7e5b4ceeb6a8e0d512ba6b0b8b0e4f3a26aa4cc5bc8ee63d2784b71200f6690e
# overlay sha256 1265573240827ce9d78cad378c154918faed569cd58de0d4a77d947afac95336
from __future__ import annotations

from datetime import datetime
from typing import Any, Callable, Literal

from .._http import RawResponse, RequestOptions
from . import types

OPERATIONS: dict[str, dict[str, Any]] = {
    "ApiKeys_create": {"id": "ApiKeys_create", "method": "POST", "path": "/v2/api-keys", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "ApiKeys_list": {"id": "ApiKeys_list", "method": "GET", "path": "/v2/api-keys", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ApiKeys_narrow": {"id": "ApiKeys_narrow", "method": "PATCH", "path": "/v2/api-keys/{key_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "ApiKeys_read": {"id": "ApiKeys_read", "method": "GET", "path": "/v2/api-keys/{key_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ApiKeys_reveal": {"id": "ApiKeys_reveal", "method": "POST", "path": "/v2/api-keys/{key_id}/reveal", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ApiKeys_revoke": {"id": "ApiKeys_revoke", "method": "DELETE", "path": "/v2/api-keys/{key_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ApiKeys_rotate": {"id": "ApiKeys_rotate", "method": "POST", "path": "/v2/api-keys/{key_id}/rotate", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Audit_events": {"id": "Audit_events", "method": "GET", "path": "/v2/audit/events", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Billing_balance": {"id": "Billing_balance", "method": "GET", "path": "/v2/billing/balance", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Billing_creditNote": {"id": "Billing_creditNote", "method": "GET", "path": "/v2/billing/refunds/{refund_id}/credit-note", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Billing_invoice": {"id": "Billing_invoice", "method": "GET", "path": "/v2/billing/payments/{payment_id}/invoice", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Billing_ledger": {"id": "Billing_ledger", "method": "GET", "path": "/v2/billing/ledger", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_abandon": {"id": "Branches_abandon", "method": "DELETE", "path": "/v2/spaces/{space_id}/branches/{branch_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_create": {"id": "Branches_create", "method": "POST", "path": "/v2/spaces/{space_id}/branches", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Branches_createCheckpoint": {"id": "Branches_createCheckpoint", "method": "POST", "path": "/v2/spaces/{space_id}/branches/{branch_id}/checkpoints", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Branches_diff": {"id": "Branches_diff", "method": "GET", "path": "/v2/spaces/{space_id}/branches/{branch_id}/diff", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_getObject": {"id": "Branches_getObject", "method": "GET", "path": "/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Branches_headObject": {"id": "Branches_headObject", "method": "HEAD", "path": "/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Branches_list": {"id": "Branches_list", "method": "GET", "path": "/v2/spaces/{space_id}/branches", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_listCheckpoints": {"id": "Branches_listCheckpoints", "method": "GET", "path": "/v2/spaces/{space_id}/branches/{branch_id}/checkpoints", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_merge": {"id": "Branches_merge", "method": "POST", "path": "/v2/spaces/{space_id}/branches/{branch_id}/merge", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Branches_putObject": {"id": "Branches_putObject", "method": "PUT", "path": "/v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}", "stage": "live", "idempotency_key": False, "body_kind": "bytes", "response_kind": "json"},
    "Branches_read": {"id": "Branches_read", "method": "GET", "path": "/v2/spaces/{space_id}/branches/{branch_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Branches_rollback": {"id": "Branches_rollback", "method": "POST", "path": "/v2/spaces/{space_id}/branches/{branch_id}/rollback", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Branches_update": {"id": "Branches_update", "method": "PATCH", "path": "/v2/spaces/{space_id}/branches/{branch_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Changes_activity": {"id": "Changes_activity", "method": "GET", "path": "/v2/spaces/{space_id}/activity", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Changes_list": {"id": "Changes_list", "method": "GET", "path": "/v2/spaces/{space_id}/changes", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Discovery_llms": {"id": "Discovery_llms", "method": "GET", "path": "/llms.txt", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "text"},
    "Discovery_openapi": {"id": "Discovery_openapi", "method": "GET", "path": "/v2/openapi.yaml", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "text"},
    "Dossiers_entry": {"id": "Dossiers_entry", "method": "GET", "path": "/v2/entries/{entry_id}/dossier", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Dossiers_file": {"id": "Dossiers_file", "method": "GET", "path": "/v2/spaces/{space_id}/files/dossier", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_card": {"id": "Entries_card", "method": "GET", "path": "/v2/entries/{entry_id}/card", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_content": {"id": "Entries_content", "method": "GET", "path": "/v2/entries/{entry_id}/content", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Entries_contentUrl": {"id": "Entries_contentUrl", "method": "GET", "path": "/v2/entries/{entry_id}/content-url", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_delete": {"id": "Entries_delete", "method": "DELETE", "path": "/v2/entries/{entry_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_diff": {"id": "Entries_diff", "method": "GET", "path": "/v2/entries/{entry_id}/diff", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_lineage": {"id": "Entries_lineage", "method": "GET", "path": "/v2/entries/{entry_id}/lineage", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_list": {"id": "Entries_list", "method": "GET", "path": "/v2/entries", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_listCopies": {"id": "Entries_listCopies", "method": "GET", "path": "/v2/entries/{entry_id}/copies", "stage": "planned", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_listVersions": {"id": "Entries_listVersions", "method": "GET", "path": "/v2/entries/{entry_id}/versions", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_processing": {"id": "Entries_processing", "method": "GET", "path": "/v2/entries/{entry_id}/processing", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_purge": {"id": "Entries_purge", "method": "POST", "path": "/v2/entries/{entry_id}/purge", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Entries_read": {"id": "Entries_read", "method": "GET", "path": "/v2/entries/{entry_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_readVersion": {"id": "Entries_readVersion", "method": "GET", "path": "/v2/entries/{entry_id}/versions/{version_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Entries_reprocess": {"id": "Entries_reprocess", "method": "POST", "path": "/v2/entries/{entry_id}/reprocess", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Entries_restore": {"id": "Entries_restore", "method": "POST", "path": "/v2/entries/{entry_id}/restore", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Entries_revert": {"id": "Entries_revert", "method": "POST", "path": "/v2/entries/{entry_id}/revert", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Entries_update": {"id": "Entries_update", "method": "PATCH", "path": "/v2/entries/{entry_id}", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Entries_updateVersionMessage": {"id": "Entries_updateVersionMessage", "method": "PATCH", "path": "/v2/entries/{entry_id}/versions/{version_id}/message", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Files_batch": {"id": "Files_batch", "method": "POST", "path": "/v2/spaces/{space_id}/files/batch", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Files_card": {"id": "Files_card", "method": "GET", "path": "/v2/spaces/{space_id}/files/card", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_contentUrl": {"id": "Files_contentUrl", "method": "GET", "path": "/v2/spaces/{space_id}/files/content-url", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_delete": {"id": "Files_delete", "method": "DELETE", "path": "/v2/spaces/{space_id}/files", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_diff": {"id": "Files_diff", "method": "GET", "path": "/v2/spaces/{space_id}/files/diff", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_head": {"id": "Files_head", "method": "HEAD", "path": "/v2/spaces/{space_id}/files", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Files_lineage": {"id": "Files_lineage", "method": "GET", "path": "/v2/spaces/{space_id}/files/lineage", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_patch": {"id": "Files_patch", "method": "PATCH", "path": "/v2/spaces/{space_id}/files", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Files_read": {"id": "Files_read", "method": "GET", "path": "/v2/spaces/{space_id}/files", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "raw"},
    "Files_revert": {"id": "Files_revert", "method": "POST", "path": "/v2/spaces/{space_id}/files/revert", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Files_versions": {"id": "Files_versions", "method": "GET", "path": "/v2/spaces/{space_id}/files/versions", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Files_write": {"id": "Files_write", "method": "PUT", "path": "/v2/spaces/{space_id}/files", "stage": "live", "idempotency_key": True, "body_kind": "bytes", "response_kind": "json"},
    "ForgetRequests_list": {"id": "ForgetRequests_list", "method": "GET", "path": "/v2/forget-requests", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ForgetRequests_undo": {"id": "ForgetRequests_undo", "method": "POST", "path": "/v2/forget-requests/{request_id}/undo", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Identity_whoami": {"id": "Identity_whoami", "method": "GET", "path": "/v2/whoami", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Ingest_ingest": {"id": "Ingest_ingest", "method": "POST", "path": "/v2/spaces/{space_id}/ingest", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Jobs_cancel": {"id": "Jobs_cancel", "method": "POST", "path": "/v2/jobs/{job_id}/cancel", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Jobs_read": {"id": "Jobs_read", "method": "GET", "path": "/v2/jobs/{job_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Knowledge_aggregate": {"id": "Knowledge_aggregate", "method": "POST", "path": "/v2/spaces/{space_id}/knowledge/tables/{entry_id}/aggregate", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Knowledge_entities": {"id": "Knowledge_entities", "method": "GET", "path": "/v2/spaces/{space_id}/knowledge/entities", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Knowledge_entity": {"id": "Knowledge_entity", "method": "GET", "path": "/v2/knowledge/entities/{entity_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Knowledge_get": {"id": "Knowledge_get", "method": "GET", "path": "/v2/knowledge/items/{item_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Knowledge_items": {"id": "Knowledge_items", "method": "GET", "path": "/v2/spaces/{space_id}/knowledge/items", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Knowledge_map": {"id": "Knowledge_map", "method": "GET", "path": "/v2/spaces/{space_id}/knowledge", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ManagementKeys_create": {"id": "ManagementKeys_create", "method": "POST", "path": "/v2/management-keys", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "ManagementKeys_list": {"id": "ManagementKeys_list", "method": "GET", "path": "/v2/management-keys", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "ManagementKeys_revoke": {"id": "ManagementKeys_revoke", "method": "DELETE", "path": "/v2/management-keys/{key_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Mcp_handshake": {"id": "Mcp_handshake", "method": "GET", "path": "/mcp", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Mcp_rpc": {"id": "Mcp_rpc", "method": "POST", "path": "/mcp", "stage": "live", "idempotency_key": False, "body_kind": "bytes", "response_kind": "text"},
    "McpToolsets_fullHandshake": {"id": "McpToolsets_fullHandshake", "method": "GET", "path": "/mcp/full", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "McpToolsets_fullRpc": {"id": "McpToolsets_fullRpc", "method": "POST", "path": "/mcp/full", "stage": "live", "idempotency_key": False, "body_kind": "bytes", "response_kind": "text"},
    "McpToolsets_leanHandshake": {"id": "McpToolsets_leanHandshake", "method": "GET", "path": "/mcp/lean", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "McpToolsets_leanRpc": {"id": "McpToolsets_leanRpc", "method": "POST", "path": "/mcp/lean", "stage": "live", "idempotency_key": False, "body_kind": "bytes", "response_kind": "text"},
    "Memories_correct": {"id": "Memories_correct", "method": "POST", "path": "/v2/memories/{memory_id}/correct", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Memories_create": {"id": "Memories_create", "method": "POST", "path": "/v2/memories", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Memories_forget": {"id": "Memories_forget", "method": "DELETE", "path": "/v2/memories/{memory_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_list": {"id": "Memories_list", "method": "GET", "path": "/v2/memories", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_provenance": {"id": "Memories_provenance", "method": "GET", "path": "/v2/memories/{memory_id}/provenance", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_read": {"id": "Memories_read", "method": "GET", "path": "/v2/memories/{memory_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_restore": {"id": "Memories_restore", "method": "POST", "path": "/v2/memories/{memory_id}/restore", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_review": {"id": "Memories_review", "method": "POST", "path": "/v2/memories/{memory_id}/review", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Memories_undo": {"id": "Memories_undo", "method": "POST", "path": "/v2/memories/{memory_id}/undo", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Memories_update": {"id": "Memories_update", "method": "PATCH", "path": "/v2/memories/{memory_id}", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "MemoryDreams_actions": {"id": "MemoryDreams_actions", "method": "GET", "path": "/v2/memory/dreams/{dream_id}/actions", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryDreams_judgments": {"id": "MemoryDreams_judgments", "method": "GET", "path": "/v2/memory/dreams/{dream_id}/judgments", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryDreams_list": {"id": "MemoryDreams_list", "method": "GET", "path": "/v2/spaces/{space_id}/memory/dreams", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryDreams_read": {"id": "MemoryDreams_read", "method": "GET", "path": "/v2/memory/dreams/{dream_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryDreams_start": {"id": "MemoryDreams_start", "method": "POST", "path": "/v2/spaces/{space_id}/memory/dreams", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "MemoryDreams_undo": {"id": "MemoryDreams_undo", "method": "POST", "path": "/v2/memory/dreams/{dream_id}/undo", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "MemoryProposals_approve": {"id": "MemoryProposals_approve", "method": "POST", "path": "/v2/memory/proposals/{proposal_id}/approve", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "MemoryProposals_list": {"id": "MemoryProposals_list", "method": "GET", "path": "/v2/spaces/{space_id}/memory/proposals", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryProposals_read": {"id": "MemoryProposals_read", "method": "GET", "path": "/v2/memory/proposals/{proposal_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemoryProposals_reject": {"id": "MemoryProposals_reject", "method": "POST", "path": "/v2/memory/proposals/{proposal_id}/reject", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "MemoryRelations_graph": {"id": "MemoryRelations_graph", "method": "POST", "path": "/v2/spaces/{space_id}/memory/graph", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "MemoryRelations_related": {"id": "MemoryRelations_related", "method": "GET", "path": "/v2/memories/{memory_id}/related", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemorySettings_read": {"id": "MemorySettings_read", "method": "GET", "path": "/v2/spaces/{space_id}/memory/settings", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "MemorySettings_update": {"id": "MemorySettings_update", "method": "PATCH", "path": "/v2/spaces/{space_id}/memory/settings", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Principals_create": {"id": "Principals_create", "method": "POST", "path": "/v2/principals", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Principals_list": {"id": "Principals_list", "method": "GET", "path": "/v2/principals", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Principals_read": {"id": "Principals_read", "method": "GET", "path": "/v2/principals/{principal_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Principals_remove": {"id": "Principals_remove", "method": "DELETE", "path": "/v2/principals/{principal_id}", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Principals_update": {"id": "Principals_update", "method": "PATCH", "path": "/v2/principals/{principal_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Profiles_read": {"id": "Profiles_read", "method": "GET", "path": "/v2/spaces/{space_id}/profile", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Proposals_approve": {"id": "Proposals_approve", "method": "POST", "path": "/v2/proposals/{proposal_id}/approve", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Proposals_diff": {"id": "Proposals_diff", "method": "GET", "path": "/v2/proposals/{proposal_id}/diff", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Proposals_list": {"id": "Proposals_list", "method": "GET", "path": "/v2/spaces/{space_id}/proposals", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Proposals_read": {"id": "Proposals_read", "method": "GET", "path": "/v2/proposals/{proposal_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Proposals_reject": {"id": "Proposals_reject", "method": "POST", "path": "/v2/proposals/{proposal_id}/reject", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Proposals_withdraw": {"id": "Proposals_withdraw", "method": "POST", "path": "/v2/proposals/{proposal_id}/withdraw", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "RequestLogs_get": {"id": "RequestLogs_get", "method": "GET", "path": "/v2/request-logs/{log_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "RequestLogs_list": {"id": "RequestLogs_list", "method": "GET", "path": "/v2/request-logs", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "RequestLogs_trace": {"id": "RequestLogs_trace", "method": "GET", "path": "/v2/retrieval/traces/{trace_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Retrieval_answer": {"id": "Retrieval_answer", "method": "POST", "path": "/v2/retrieval/answer", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Retrieval_buildContext": {"id": "Retrieval_buildContext", "method": "POST", "path": "/v2/retrieval/context", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Retrieval_contextFeedback": {"id": "Retrieval_contextFeedback", "method": "POST", "path": "/v2/retrieval/context/{pack_id}/feedback", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "none"},
    "Retrieval_search": {"id": "Retrieval_search", "method": "POST", "path": "/v2/retrieval/search", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Snapshots_create": {"id": "Snapshots_create", "method": "POST", "path": "/v2/spaces/{space_id}/snapshots", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Snapshots_delete": {"id": "Snapshots_delete", "method": "DELETE", "path": "/v2/snapshots/{snapshot_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "none"},
    "Snapshots_list": {"id": "Snapshots_list", "method": "GET", "path": "/v2/spaces/{space_id}/snapshots", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Snapshots_read": {"id": "Snapshots_read", "method": "GET", "path": "/v2/snapshots/{snapshot_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Spaces_create": {"id": "Spaces_create", "method": "POST", "path": "/v2/spaces", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Spaces_delete": {"id": "Spaces_delete", "method": "DELETE", "path": "/v2/spaces/{space_id}", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Spaces_ensure": {"id": "Spaces_ensure", "method": "PUT", "path": "/v2/spaces/{space_id}", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Spaces_list": {"id": "Spaces_list", "method": "GET", "path": "/v2/spaces", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Spaces_listMembers": {"id": "Spaces_listMembers", "method": "GET", "path": "/v2/spaces/{space_id}/members", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Spaces_processing": {"id": "Spaces_processing", "method": "GET", "path": "/v2/spaces/{space_id}/processing", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Spaces_read": {"id": "Spaces_read", "method": "GET", "path": "/v2/spaces/{space_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Spaces_removeMember": {"id": "Spaces_removeMember", "method": "DELETE", "path": "/v2/spaces/{space_id}/members/{principal_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "none"},
    "Spaces_setMember": {"id": "Spaces_setMember", "method": "PUT", "path": "/v2/spaces/{space_id}/members/{principal_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Spaces_transfer": {"id": "Spaces_transfer", "method": "POST", "path": "/v2/spaces/{space_id}/transfer", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Spaces_update": {"id": "Spaces_update", "method": "PATCH", "path": "/v2/spaces/{space_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Tasks_recordTask": {"id": "Tasks_recordTask", "method": "POST", "path": "/v2/spaces/{space_id}/tasks", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Transfers_archiveUrl": {"id": "Transfers_archiveUrl", "method": "GET", "path": "/v2/jobs/{job_id}/content-url", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Transfers_createExport": {"id": "Transfers_createExport", "method": "POST", "path": "/v2/spaces/{space_id}/exports", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Transfers_createFork": {"id": "Transfers_createFork", "method": "POST", "path": "/v2/spaces/{space_id}/forks", "stage": "planned", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Transfers_createImport": {"id": "Transfers_createImport", "method": "POST", "path": "/v2/spaces/{space_id}/imports", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Trash_purge": {"id": "Trash_purge", "method": "POST", "path": "/v2/spaces/{space_id}/trash/purge", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Tree_list": {"id": "Tree_list", "method": "GET", "path": "/v2/spaces/{space_id}/tree", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Tree_operations": {"id": "Tree_operations", "method": "POST", "path": "/v2/spaces/{space_id}/tree/operations", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Uploads_abort": {"id": "Uploads_abort", "method": "POST", "path": "/v2/uploads/{upload_id}/abort", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "none"},
    "Uploads_complete": {"id": "Uploads_complete", "method": "POST", "path": "/v2/uploads/{upload_id}/complete", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Uploads_create": {"id": "Uploads_create", "method": "POST", "path": "/v2/spaces/{space_id}/uploads", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Uploads_parts": {"id": "Uploads_parts", "method": "POST", "path": "/v2/uploads/{upload_id}/parts", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Usage_limits": {"id": "Usage_limits", "method": "GET", "path": "/v2/limits", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Usage_queue": {"id": "Usage_queue", "method": "GET", "path": "/v2/queue", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Usage_usage": {"id": "Usage_usage", "method": "GET", "path": "/v2/usage", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Usage_usageHistory": {"id": "Usage_usageHistory", "method": "GET", "path": "/v2/usage/history", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Usage_usageHistoryExport": {"id": "Usage_usageHistoryExport", "method": "GET", "path": "/v2/usage/history/export", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "text"},
    "UsageControl_acknowledge": {"id": "UsageControl_acknowledge", "method": "POST", "path": "/v2/billing/alerts/{alert_id}/acknowledge", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "UsageControl_acknowledgeAll": {"id": "UsageControl_acknowledgeAll", "method": "POST", "path": "/v2/billing/alerts/acknowledge", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "UsageControl_alerts": {"id": "UsageControl_alerts", "method": "GET", "path": "/v2/billing/alerts", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "UsageControl_controls": {"id": "UsageControl_controls", "method": "GET", "path": "/v2/billing/controls", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "UsageControl_exportUsage": {"id": "UsageControl_exportUsage", "method": "GET", "path": "/v2/billing/usage/export", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "text"},
    "UsageControl_prices": {"id": "UsageControl_prices", "method": "GET", "path": "/v2/billing/prices", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "UsageControl_usage": {"id": "UsageControl_usage", "method": "GET", "path": "/v2/billing/usage", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Versions_batchStatus": {"id": "Versions_batchStatus", "method": "POST", "path": "/v2/versions/batch-status", "stage": "live", "idempotency_key": False, "body_kind": "json", "response_kind": "json"},
    "Versions_status": {"id": "Versions_status", "method": "GET", "path": "/v2/versions/{version_id}/status", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Webhooks_create": {"id": "Webhooks_create", "method": "POST", "path": "/v2/spaces/{space_id}/webhooks", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
    "Webhooks_delete": {"id": "Webhooks_delete", "method": "DELETE", "path": "/v2/webhooks/{webhook_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "none"},
    "Webhooks_deliveries": {"id": "Webhooks_deliveries", "method": "GET", "path": "/v2/webhooks/{webhook_id}/deliveries", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Webhooks_list": {"id": "Webhooks_list", "method": "GET", "path": "/v2/spaces/{space_id}/webhooks", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Webhooks_read": {"id": "Webhooks_read", "method": "GET", "path": "/v2/webhooks/{webhook_id}", "stage": "live", "idempotency_key": False, "body_kind": "none", "response_kind": "json"},
    "Webhooks_rotateSecret": {"id": "Webhooks_rotateSecret", "method": "POST", "path": "/v2/webhooks/{webhook_id}/rotate-secret", "stage": "live", "idempotency_key": True, "body_kind": "none", "response_kind": "json"},
    "Webhooks_update": {"id": "Webhooks_update", "method": "PATCH", "path": "/v2/webhooks/{webhook_id}", "stage": "live", "idempotency_key": True, "body_kind": "json", "response_kind": "json"},
}


class DeveloperOperations:
    """One request per operation of the specification. The resources call these; use `mb.raw` to go around them."""

    def __init__(self, send: Callable[..., Any]) -> None:
        self._send = send

    def api_keys_create(self, *, body: types.CreateApiKeyRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.IssuedApiKey:
        """Issue an API key. Only a `tenant_admin` can issue keys; an Agent cannot issue its own. An account holds at most `tenant_api_keys` live keys (`GET /v2/limits`); one more returns 409 `tenant_limit_reached`. With prepaid tokens on, a key with a token limit cannot issue keys (403 `key_token_limited`). In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs no capability.
        
        `POST /v2/api-keys`
        """
        return self._send(OPERATIONS["ApiKeys_create"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def api_keys_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.ApiKey]:
        """Keys of this tenant, without their secrets, ordered by id. Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
        
        `GET /v2/api-keys`
        """
        return self._send(OPERATIONS["ApiKeys_list"], path_params={}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def api_keys_narrow(self, *, key_id: types.Id, body: types.NarrowApiKeyRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.ApiKey:
        """Take access away from a live key without replacing it: fewer capabilities, fewer Spaces, an earlier expiry. It also
        takes a new name. Send at least one. The token stays the same and the next request made with it has the smaller access.
        
        A key is only ever narrowed. A capability the key does not have, a Space outside its list, or a later expiry
        returns 409 `api_key_only_narrows`: issue a new key instead. A revoked or expired key returns 409
        `api_key_not_live`. The callers are those who may revoke the key, a management key included. The change is written
        to the audit log with the values before and after. Needs no capability.
        
        `PATCH /v2/api-keys/{key_id}`
        """
        return self._send(OPERATIONS["ApiKeys_narrow"], path_params={"key_id": key_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def api_keys_read(self, *, key_id: types.Id, options: RequestOptions | None = None) -> types.ApiKey:
        """Read one key's record, without its secret; the token is returned when the key is issued or rotated, and by `POST /v2/api-keys/{key_id}/reveal` while `revealable` is true. Requires `tenant_admin` and a key without Space restrictions. An id this tenant does not have returns 404 `not_found`. Needs no capability.
        
        `GET /v2/api-keys/{key_id}`
        """
        return self._send(OPERATIONS["ApiKeys_read"], path_params={"key_id": key_id}, query={}, headers={}, options=options)

    def api_keys_reveal(self, *, key_id: types.Id, options: RequestOptions | None = None) -> types.RevealedApiKey:
        """Return a live key's token again, so the same key can be added to another client. Needs a person: a console session or an OIDC sign-in. A request made with an API key is refused (403 `forbidden`), except, on a deployment with neither console sign-in nor OIDC, the root key issued by the operator's bootstrap or recovery command; keys issued through the API, such as agents' keys, never can. An MCP connection or a delegated token cannot call it either. The caller also needs the authority to rotate the key: the `tenant_admin` role and, in an account with a team, the same ownership rules as rotation; a calling key must have no Space restrictions and capabilities that include the shown key's, and a restricted calling key may only show keys of its own principal. The key must have `revealable: true`: a key issued with `revealable: false`, or before the deployment kept keys for showing again, returns 409 `key_not_revealable`; a revoked or expired key returns 409 `api_key_not_live`; the key of an MCP connection returns 409 `managed_key`; a deployment that keeps no keys for showing again returns 503 `key_reveal_unavailable`. A deployment may require a recent sign-in (403 `recent_sign_in_required`). At most 10 reveals per hour by one principal and 30 per hour in one account (429 `key_reveal_limit_reached` with `Retry-After`). Every reveal is written to the audit log as `api_key.reveal`. The response is never cached. Needs the `tenant_admin` role and no capability.
        
        `POST /v2/api-keys/{key_id}/reveal`
        """
        return self._send(OPERATIONS["ApiKeys_reveal"], path_params={"key_id": key_id}, query={}, headers={}, options=options)

    def api_keys_revoke(self, *, key_id: types.Id, options: RequestOptions | None = None) -> types.ApiKey:
        """Revoke a key. Subsequent requests made with it return 401. Revoking an already revoked key returns it unchanged. A `tenant_admin` key can always revoke itself, even if it has Space restrictions. In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
        
        `DELETE /v2/api-keys/{key_id}`
        """
        return self._send(OPERATIONS["ApiKeys_revoke"], path_params={"key_id": key_id}, query={}, headers={}, options=options)

    def api_keys_rotate(self, *, key_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.IssuedApiKey:
        """Issue a replacement with the same principal, name, Spaces, metadata scope, and expiry, and revoke the old key in one transaction; capabilities the principal has lost since are left out. Rotating a revoked or expired key returns 409 `api_key_not_live`. A key cannot rotate itself (409 `self_rotation_not_allowed`): a lost response would leave nothing to authenticate with. Instead, issue a new key with `POST /v2/api-keys`, switch to it, and then revoke the old one. With prepaid tokens on, the new key keeps the old key's token limit and continues its usage, and a key with a token limit cannot rotate keys (403 `key_token_limited`). In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
        
        `POST /v2/api-keys/{key_id}/rotate`
        """
        return self._send(OPERATIONS["ApiKeys_rotate"], path_params={"key_id": key_id}, query={}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def audit_events(self, *, cursor: types.Cursor | None = None, limit: int | None = None, space_id: types.SpaceRef | None = None, key_id: types.Id | None = None, actor_id: types.Id | None = None, options: RequestOptions | None = None) -> types.Page[types.AuditEvent]:
        """Governance and access events, newest first, kept for 365 days. Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
        
        `GET /v2/audit/events`
        """
        return self._send(OPERATIONS["Audit_events"], path_params={}, query={"cursor": cursor, "limit": limit, "space_id": space_id, "key_id": key_id, "actor_id": actor_id}, headers={}, options=options)

    def billing_balance(self, *, options: RequestOptions | None = None) -> types.BillingBalance:
        """The account's token balance, debt, rate tier and price sheet. Requires `tenant_admin`, `knowledge:manage` and a
        key without Space or metadata restrictions (in the console: the team's owner or an admin); anything else is 403.
        Only on deployments that sell prepaid tokens; elsewhere 404.
        
        `GET /v2/billing/balance`
        """
        return self._send(OPERATIONS["Billing_balance"], path_params={}, query={}, headers={}, options=options)

    def billing_credit_note(self, *, refund_id: str, options: RequestOptions | None = None) -> RawResponse:
        """The payment provider's credit note for one of the account's refunds, as a PDF download (`receipt_url` of a
        `refund` ledger entry links it). Same access and errors as the invoice; 404 `not_found` for a refund that is not
        on this account's ledger. Only on deployments that sell prepaid tokens; elsewhere 404.
        
        `GET /v2/billing/refunds/{refund_id}/credit-note`
        """
        return self._send(OPERATIONS["Billing_creditNote"], path_params={"refund_id": refund_id}, query={}, headers={}, options=options)

    def billing_invoice(self, *, payment_id: str, options: RequestOptions | None = None) -> RawResponse:
        """The payment provider's invoice for one of the account's payments, as a PDF download (`receipt_url` of a paid
        purchase links it). The provider is the Merchant of Record: it issues the invoice and also emails it to the buyer.
        Same access as the balance. 404 `not_found` for a payment that is not this account's paid purchase (whoever's it
        is), 404 `receipt_not_available` when the provider has no invoice for it yet, 503 `payment_provider_unavailable`
        when the provider cannot be reached or does not return a PDF. Only on deployments that sell prepaid tokens;
        elsewhere 404.
        
        `GET /v2/billing/payments/{payment_id}/invoice`
        """
        return self._send(OPERATIONS["Billing_invoice"], path_params={"payment_id": payment_id}, query={}, headers={}, options=options)

    def billing_ledger(self, *, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.LedgerPage:
        """Every change of the balance, newest first. Same access as the balance. Only on deployments that sell prepaid
        tokens; elsewhere 404.
        
        `GET /v2/billing/ledger`
        """
        return self._send(OPERATIONS["Billing_ledger"], path_params={}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def branches_abandon(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, options: RequestOptions | None = None) -> types.Branch:
        """Abandon a branch. It stays readable for 7 days, then is reclaimed. Abandoning it again returns 200 with the branch; a merged branch returns 409 `branch_not_active`. Needs `knowledge:write`.
        
        `DELETE /v2/spaces/{space_id}/branches/{branch_id}`
        """
        return self._send(OPERATIONS["Branches_abandon"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={}, options=options)

    def branches_create(self, *, space_id: types.SpaceRef, body: types.CreateBranchRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Branch:
        """Open a branch. Needs write access to the Space and nothing more: `write_mode` applies when you merge, not here.
        Returns 409 `branch_name_taken` when an active branch already has the name, or 409 `branch_limit_reached` when the
        Space holds as many active branches as it may. A member with a `read_root` in this Space gets 403
        `outside_read_root` here and on every branch endpoint. Copying a branch or a checkpoint that holds more than
        `branch_paths` paths (`GET /v2/limits`) returns 409 `branch_too_large`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/branches`
        """
        return self._send(OPERATIONS["Branches_create"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def branches_create_checkpoint(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, body: types.CreateCheckpointRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Checkpoint:
        """Save the branch's own changes under a name, so `POST .../rollback` can return to them. `git` is an opaque object kept as sent, at most 4 MiB, and a `remote_url` in it must not carry credentials (422). A branch holds at most `branch_checkpoints` checkpoints (`GET /v2/limits`); one more returns 409 `checkpoint_limit_reached`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/branches/{branch_id}/checkpoints`
        """
        return self._send(OPERATIONS["Branches_createCheckpoint"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def branches_diff(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, path: types.Path | None = None, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.BranchDiffItem]:
        """Paths this branch changed, text files with a unified diff. `path` narrows to a file or a directory. Order is stable, not alphabetical. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/branches/{branch_id}/diff`
        """
        return self._send(OPERATIONS["Branches_diff"], path_params={"space_id": space_id, "branch_id": branch_id}, query={"path": path, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def branches_get_object(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, sha256: str, range: str | None = None, options: RequestOptions | None = None) -> RawResponse:
        """Read the object's bytes. Supports `Range` requests. Works on merged and abandoned branches until they are reclaimed. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
        """
        return self._send(OPERATIONS["Branches_getObject"], path_params={"space_id": space_id, "branch_id": branch_id, "sha256": sha256}, query={}, headers={"Range": range}, options=options)

    def branches_head_object(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, sha256: str, options: RequestOptions | None = None) -> RawResponse:
        """Check whether the branch holds an object without reading its bytes. Returns 200 with `Content-Length` when it does, or returns 404 `object_not_found` when it does not. Works on merged and abandoned branches until they are reclaimed. Needs `knowledge:read`.
        
        `HEAD /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
        """
        return self._send(OPERATIONS["Branches_headObject"], path_params={"space_id": space_id, "branch_id": branch_id, "sha256": sha256}, query={}, headers={}, options=options)

    def branches_list(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Branch]:
        """Branches of a Space, in every state, ordered by id. For a member limited to a `read_root`, every branch endpoint returns 403 `outside_read_root`. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/branches`
        """
        return self._send(OPERATIONS["Branches_list"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def branches_list_checkpoints(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Checkpoint]:
        """Checkpoints of a branch, newest first. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/branches/{branch_id}/checkpoints`
        """
        return self._send(OPERATIONS["Branches_listCheckpoints"], path_params={"space_id": space_id, "branch_id": branch_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def branches_merge(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, body: types.MergeRequest, idempotency_key: types.IdempotencyKey | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.MergeResult | types.JobReceipt:
        """Write the branch into main, all paths or none, each as a new version with `message`. Requires `Idempotency-Key`.
        Each path counts as one write. Conflicts return 409 `merge_conflict` with `error.conflicts`. A merge over 1000
        paths returns 409 `merge_too_large`; use `paths`, or send `Prefer: respond-async` to run it as a job of up to
        10,000 paths (returns 202 with `job_id`). A job plans every path first and fails with `merge_conflict` and
        `result.conflicts` without writing anything; then it merges 200 paths at a time, so a conflict that appears midway
        stops it with the merged paths already gone from the branch: merge again for the rest. A branch has one merge job
        at a time, and while it is queued or running, any merge of that branch and any write that changes the branch's
        files (file writes, tree operations, uploads, rollback) returns 409 `merge_in_progress`; renaming the branch,
        creating checkpoints, and abandoning it still work, and abandoning stops the job. An Agent merging a file it does
        not own needs `write_mode: direct`, or the request returns 403 `proposal_required`; with
        `Prefer: handling=proposal` its changes to such files become proposals, listed in `proposed_items`, while deleting
        one still returns 403 `proposal_required` without writing anything. Symlinks do not reach main and are listed in
        `skipped`. Mode `755` is kept as the metadata key `mirabase.mode`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/branches/{branch_id}/merge`
        """
        return self._send(OPERATIONS["Branches_merge"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={"Idempotency-Key": idempotency_key, "Prefer": prefer}, body=body, options=options)

    def branches_put_object(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, sha256: str, body: bytes, content_type: str | None = None, options: RequestOptions | None = None) -> types.BranchObject:
        """Store an opaque object, at most 16 MiB. Objects hold Git bundles and overlays: they are not paths, do not appear
        in `tree` or `changes`, are not merged, parsed, or indexed, and count toward `storage_bytes`. A body that does not
        hash to `sha256` returns 422 `checksum_mismatch`. Returns 201 with `created: true` for a new object, or 200 with
        `created: false` if the branch already has it. An inactive branch returns 409 `branch_not_active`. Needs
        `knowledge:write`.
        
        `PUT /v2/spaces/{space_id}/branches/{branch_id}/objects/{sha256}`
        """
        return self._send(OPERATIONS["Branches_putObject"], path_params={"space_id": space_id, "branch_id": branch_id, "sha256": sha256}, query={}, headers={}, body=body, content_type=content_type, options=options)

    def branches_read(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, options: RequestOptions | None = None) -> types.Branch:
        """Read one branch. `main_changed_paths` is the number of paths changed on main since `base_change_seq`. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/branches/{branch_id}`
        """
        return self._send(OPERATIONS["Branches_read"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={}, options=options)

    def branches_rollback(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, body: types.RollbackRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Branch:
        """Return to a checkpoint of this branch. Later checkpoints stay, so a rollback can be undone. Older `changes` cursors for this branch then return 410 `cursor_expired`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/branches/{branch_id}/rollback`
        """
        return self._send(OPERATIONS["Branches_rollback"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def branches_update(self, *, space_id: types.SpaceRef, branch_id: types.BranchRef, body: types.UpdateBranchRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Branch:
        """Rename a branch, or renew it by setting `ttl_days`. Send at least one field. Needs `knowledge:write`.
        
        `PATCH /v2/spaces/{space_id}/branches/{branch_id}`
        """
        return self._send(OPERATIONS["Branches_update"], path_params={"space_id": space_id, "branch_id": branch_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def changes_activity(self, *, space_id: types.SpaceRef, days: int | None = None, actor_id: str | None = None, exclude_actor: str | None = None, session_id: str | None = None, options: RequestOptions | None = None) -> types.SpaceActivity:
        """Summarize the change feed of the last `days` days per principal and per Entry. Read it before planning work in a
        shared Space to see what others are doing and avoid editing the same file. It scans at most the last 1000 changes
        (`truncated` is `true` when the period held more) and lists at most 50 Entries per principal. It shows only what
        `changes` would show you: a member with a `read_root` sees only changes under it. Main only. Needs
        `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/activity`
        """
        return self._send(OPERATIONS["Changes_activity"], path_params={"space_id": space_id}, query={"days": days, "actor_id": actor_id, "exclude_actor": exclude_actor, "session_id": session_id}, headers={}, options=options)

    def changes_list(self, *, space_id: types.SpaceRef, branch: types.BranchRef | None = None, cursor: types.Cursor | None = None, wait: int | None = None, limit: int | None = None, ops: str | None = None, actor_id: str | None = None, exclude_actor: str | None = None, session_id: str | None = None, connection_id: str | None = None, options: RequestOptions | None = None) -> types.ChangeFeed | types.BranchChangeFeed:
        """Read the ordered change feed, kept for 90 days. An expired cursor returns 410 `cursor_expired`; use `tree` to resync. With `branch`, the response is `DevBranchChangeFeed` and takes that branch's own cursors from `tree?branch=`. For a member with a `read_root`, only events under it appear: a file moved in is `create`, and a file moved out is `delete` without `path`. A page reads at most `limit` events before filtering, so `data` can be shorter or empty while `has_more` is `true`; with `wait`, a page emptied by filtering keeps waiting. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/changes`
        """
        return self._send(OPERATIONS["Changes_list"], path_params={"space_id": space_id}, query={"branch": branch, "cursor": cursor, "wait": wait, "limit": limit, "ops": ops, "actor_id": actor_id, "exclude_actor": exclude_actor, "session_id": session_id, "connection_id": connection_id}, headers={}, options=options)

    def discovery_llms(self, *, options: RequestOptions | None = None) -> str:
        """Machine-readable guide to this API, served without credentials.
        
        `GET /llms.txt`
        """
        return self._send(OPERATIONS["Discovery_llms"], path_params={}, query={}, headers={}, options=options)

    def discovery_openapi(self, *, options: RequestOptions | None = None) -> str:
        """This OpenAPI document, served without credentials.
        
        `GET /v2/openapi.yaml`
        """
        return self._send(OPERATIONS["Discovery_openapi"], path_params={}, query={}, headers={}, options=options)

    def dossiers_entry(self, *, entry_id: types.Id, days: int | None = None, options: RequestOptions | None = None) -> types.SourceDossier:
        """Everything already recorded about one source: who stored each version, its metadata, how it was processed and
        what came out, its dates (what the text states, never the write time), the sources related to it and the rule
        that relates them, and how it was used in the last `days`. Nothing is computed by a model; a source you cannot
        read is never named or counted. Who did what is given for every caller only to callers that may read the request
        log (a `tenant_admin` key with `knowledge:manage` and no narrowing, or the console session of the Owner or an
        Admin); others see their own. While a forget request is in effect, dates and the language are read from the text
        with the sentences it covers masked. A console session may read a dossier by id (not by path); it counts against
        the plan's read rate and takes a retrieval slot. `branch` is 422 `validation_error`: a branch has no processed
        content. A key with a
        `metadata_scope` gets 403 `scoped_key_route_unavailable`. Returns 404 `not_found` if the Entry does not exist or
        you cannot see it. Only on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/dossier`
        """
        return self._send(OPERATIONS["Dossiers_entry"], path_params={"entry_id": entry_id}, query={"days": days}, headers={}, options=options)

    def dossiers_file(self, *, space_id: types.SpaceRef, path: types.Path, days: int | None = None, options: RequestOptions | None = None) -> types.SourceDossier:
        """`GET /v2/entries/{entry_id}/dossier` for the file at `path`, resolved as `GET files` resolves it. Main only:
        `branch` is 422 `validation_error`. A key with a `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on
        deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/dossier`
        """
        return self._send(OPERATIONS["Dossiers_file"], path_params={"space_id": space_id}, query={"path": path, "days": days}, headers={}, options=options)

    def entries_card(self, *, entry_id: types.Id, options: RequestOptions | None = None) -> types.FileCard:
        """Return the File Card of this Entry: what it holds, without reading it. The summary, the outline with anchors usable as a text `offset`, up to 20 memories distilled from it (`GET /v2/memories?entry_id=`), column names and types of a table, and copies, supersession and derivation that already exist. Nothing is generated on read; `state` says which parts are still being produced. Returns 404 `not_found` if the Entry does not exist or you cannot see it. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/card`
        """
        return self._send(OPERATIONS["Entries_card"], path_params={"entry_id": entry_id}, query={}, headers={}, options=options)

    def entries_content(self, *, entry_id: types.Id, view: types.FileView | None = None, version: types.Id | None = None, as_of: str | datetime | None = None, offset: int | None = None, max_chars: int | None = None, range: str | None = None, if_range: str | None = None, if_none_match: str | None = None, options: RequestOptions | None = None) -> RawResponse:
        """The same views as `GET files`, by id: `view=raw` (default) returns bytes, `meta` returns the Entry, and the rest return a content view. An Entry ingested from a URL has no raw bytes: `view=raw` returns 422 `view_not_available`; read `view=text` instead. With `view=raw`, `Range`, `If-Range`, and `If-None-Match` work as on `GET files`. With `as_of`, the version the Entry had at that moment is read (the newest one written by then; a proposal or a discarded edit never counts), for any moment however old, and the response carries `Mirabase-As-Of`; a moment before the Entry existed returns 404, and `view=meta` returns 422 `view_not_available`. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/content`
        """
        return self._send(OPERATIONS["Entries_content"], path_params={"entry_id": entry_id}, query={"view": view, "version": version, "as_of": as_of, "offset": offset, "max_chars": max_chars}, headers={"Range": range, "If-Range": if_range, "If-None-Match": if_none_match}, options=options)

    def entries_content_url(self, *, entry_id: types.Id, version: types.Id | None = None, as_of: str | datetime | None = None, expires_in: int | None = None, options: RequestOptions | None = None) -> types.ContentUrl:
        """A signed URL for the original bytes of `version` (default: the latest), valid for `expires_in` seconds (60 to 300, default 60). A signed URL cannot be revoked: one issued before the key is revoked or the member removed keeps working until it expires, so ask for no more time than you need. Same checks as `view=raw`; an Entry ingested from a URL returns 422 `view_not_available`. The access is audited before the URL is signed. An original kept on the server instead of in object storage, and a conversation in which a forget request hides something, return 409 `content_url_unavailable`; read `view=raw` instead. 503 `original_unavailable` means the URL could not be signed right now: retry later. With `as_of`, the URL is for the version the Entry had at that moment. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/content-url`
        """
        return self._send(OPERATIONS["Entries_contentUrl"], path_params={"entry_id": entry_id}, query={"version": version, "as_of": as_of, "expires_in": expires_in}, headers={}, options=options)

    def entries_delete(self, *, entry_id: types.Id, if_match: str | None = None, options: RequestOptions | None = None) -> types.FileDeletion:
        """Move an Entry to the trash. Requires `knowledge:write` and at least the `editor` role, the same as `DELETE files`; if the Entry is a file, its path moves to the trash with it. `restore` brings it back. A second delete returns 404 `not_found`.
        
        `DELETE /v2/entries/{entry_id}`
        """
        return self._send(OPERATIONS["Entries_delete"], path_params={"entry_id": entry_id}, query={}, headers={"If-Match": if_match}, options=options)

    def entries_diff(self, *, entry_id: types.Id, from_: types.Id, to: types.Id | None = None, options: RequestOptions | None = None) -> types.VersionDiff:
        """Compare two versions of this Entry. `to` defaults to the latest. Returns 404 `not_found` if the version does not exist or you cannot see it. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/diff`
        """
        return self._send(OPERATIONS["Entries_diff"], path_params={"entry_id": entry_id}, query={"from": from_, "to": to}, headers={}, options=options)

    def entries_lineage(self, *, entry_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Lineage:
        """Return where this Entry came from (created, copied, or merged from a branch) and how each version was created, newest first. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/lineage`
        """
        return self._send(OPERATIONS["Entries_lineage"], path_params={"entry_id": entry_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def entries_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, space_id: types.SpaceRef | None = None, trashed: bool | None = None, metadata: str | None = None, q: str | None = None, state: types.KnowledgeState | None = None, options: RequestOptions | None = None) -> types.Page[types.Entry]:
        """Entries visible to the caller, optionally narrowed to one Space (`space_id`, which also takes `default` or `ext:<external_id>`). Memories and Agent profiles are not listed here. Ordered by id, descending; the order is stable while you page. `trashed=true` lists the trash instead: Entries that were deleted and can still be restored, each with `trash` (when it was trashed, and the path a file had). `q` and `state` narrow either list. A purged Entry is in neither list. A member with a `read_root` sees no trashed Entries. Needs `knowledge:read`.
        
        `GET /v2/entries`
        """
        return self._send(OPERATIONS["Entries_list"], path_params={}, query={"cursor": cursor, "limit": limit, "space_id": space_id, "trashed": trashed, "metadata": metadata, "q": q, "state": state}, headers={}, options=options)

    def entries_list_copies(self, *, entry_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.EntryCopy]:
        """Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
        
        Planned: the Entries copied from this one that you can see, newest first.
        
        `GET /v2/entries/{entry_id}/copies`
        """
        return self._send(OPERATIONS["Entries_listCopies"], path_params={"entry_id": entry_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def entries_list_versions(self, *, entry_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Version]:
        """List the versions of an Entry, newest first. A version with `proposal` is only a proposed change, never the current version; the Space owner and the Agent that wrote it see it in the list. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/versions`
        """
        return self._send(OPERATIONS["Entries_listVersions"], path_params={"entry_id": entry_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def entries_processing(self, *, entry_id: types.Id, include: Literal["memory_changes"] | None = None, options: RequestOptions | None = None) -> types.EntryProcessing:
        """Return the processing progress of the Entry's latest version: `status`, `knowledge_state`, the current `stage` with `progress` and, while it waits, `queue`; when it failed, `error`. Search finds the version once `stage` is `enriching` or `ready`. Poll this after a 202 from ingest, or send `Prefer: wait` on the write instead. For many files at once, poll `GET /v2/spaces/{space_id}/processing`. `POST .../reprocess` retries a failed version. For a conversation batch or a file, text or web page distilled as document memory, `include=memory_changes` adds `memory_changes` once `memory.state` is `ready`: what distilling it added, updated or left unchanged. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/processing`
        """
        return self._send(OPERATIONS["Entries_processing"], path_params={"entry_id": entry_id}, query={"include": include}, headers={}, options=options)

    def entries_purge(self, *, entry_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Erase an Entry, live or trashed, with every version and its path. The Space's branches and checkpoints lose the file too, even where a branch had edited or moved it, any other branch file with the same bytes as one of its versions, and new files on the same branch with the bytes it has there. An edit of another file that a branch had moved to its path goes too. Other copies of a branch edit stay until their branch is deleted; other files on main stay. Cannot be undone. Needs `knowledge:manage` and the Space owner role. Storage quota is freed immediately; the job finishes the erasure.
        
        `POST /v2/entries/{entry_id}/purge`
        """
        return self._send(OPERATIONS["Entries_purge"], path_params={"entry_id": entry_id}, query={}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def entries_read(self, *, entry_id: types.Id, options: RequestOptions | None = None) -> types.Entry:
        """Read one Entry: its `file` (path, size, media type, and ETag) when it has a path, `latest_version_id`, `metadata`, and `occurred_at`. Needs `knowledge:read`. Returns 404 `not_found` if the Entry does not exist or the caller cannot see it.
        
        `GET /v2/entries/{entry_id}`
        """
        return self._send(OPERATIONS["Entries_read"], path_params={"entry_id": entry_id}, query={}, headers={}, options=options)

    def entries_read_version(self, *, entry_id: types.Id, version_id: types.Id, options: RequestOptions | None = None) -> types.Version:
        """Read one version of an Entry. A version's content never changes; its `status` does while it is processed. Returns 404 `not_found` if the version does not exist, belongs to another Entry, or cannot be seen by the caller. Needs `knowledge:read`.
        
        `GET /v2/entries/{entry_id}/versions/{version_id}`
        """
        return self._send(OPERATIONS["Entries_readVersion"], path_params={"entry_id": entry_id, "version_id": version_id}, query={}, headers={}, options=options)

    def entries_reprocess(self, *, entry_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Retry the latest version if it failed; otherwise, process it again. If processing is already in flight, returns 409 `job_in_flight` with its `job_id`. Needs `knowledge:write`.
        
        `POST /v2/entries/{entry_id}/reprocess`
        """
        return self._send(OPERATIONS["Entries_reprocess"], path_params={"entry_id": entry_id}, query={}, headers={"Idempotency-Key": idempotency_key, "Prefer": prefer}, options=options)

    def entries_restore(self, *, entry_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Entry:
        """Restore a trashed Entry and its path. If the path is occupied, returns 409 `path_conflict` without renaming anything. A purged Entry returns 409. An Entry that is not in the trash is returned unchanged. Needs `knowledge:write`.
        
        `POST /v2/entries/{entry_id}/restore`
        """
        return self._send(OPERATIONS["Entries_restore"], path_params={"entry_id": entry_id}, query={}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def entries_revert(self, *, entry_id: types.Id, body: types.RevertRequest, idempotency_key: types.IdempotencyKey | None = None, if_match: str | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.Entry:
        """Write the content of an older version as a new version. Without `If-Match` the last write wins. Reverting to the latest version does nothing. The response carries the new version's `ETag`, as a file write does. Needs `knowledge:write`.
        
        `POST /v2/entries/{entry_id}/revert`
        """
        return self._send(OPERATIONS["Entries_revert"], path_params={"entry_id": entry_id}, query={}, headers={"Idempotency-Key": idempotency_key, "If-Match": if_match, "Prefer": prefer}, body=body, options=options)

    def entries_update(self, *, entry_id: types.Id, body: types.UpdateEntryRequest, options: RequestOptions | None = None) -> types.Entry:
        """Change an Entry's `title`, `metadata`, `metadata_patch`, `memory_exclude`, or `occurred_at`; send at least one. A new `title` writes a new version; the others do not. A file's title is its name: rename or move it with `tree/operations`. Needs `knowledge:write`.
        
        `PATCH /v2/entries/{entry_id}`
        """
        return self._send(OPERATIONS["Entries_update"], path_params={"entry_id": entry_id}, query={}, headers={}, body=body, options=options)

    def entries_update_version_message(self, *, entry_id: types.Id, version_id: types.Id, body: types.UpdateVersionMessageRequest, options: RequestOptions | None = None) -> types.Version:
        """Replace the message of one version, at most 120 characters. The message is the only part of a version you can change. Only the Space owner can do this. Needs `knowledge:write`.
        
        `PATCH /v2/entries/{entry_id}/versions/{version_id}/message`
        """
        return self._send(OPERATIONS["Entries_updateVersionMessage"], path_params={"entry_id": entry_id, "version_id": version_id}, query={}, headers={}, body=body, options=options)

    def files_batch(self, *, space_id: types.SpaceRef, body: types.FileBatchRequest, branch: types.BranchRef | None = None, idempotency_key: types.IdempotencyKey | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.FileBatchResponse:
        """Write and delete several text files in one request: 1 to 50 items, each `put` at most 64 KiB of UTF-8 text, and at most 1 MiB in total (413 `payload_too_large` over that). Each item commits on its own, in order, and the response has one result per item. `Prefer: handling=proposal` applies to every `put`: an item that becomes a proposal has status 202 and `proposal`. Deletes are never proposals. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/files/batch`
        """
        return self._send(OPERATIONS["Files_batch"], path_params={"space_id": space_id}, query={"branch": branch}, headers={"Idempotency-Key": idempotency_key, "Prefer": prefer}, body=body, options=options)

    def files_card(self, *, space_id: types.SpaceRef, path: types.Path, options: RequestOptions | None = None) -> types.FileCard:
        """`GET /v2/entries/{entry_id}/card` for the file at `path`: its summary, outline, memories, table shape and related files, without reading it. Main only: `branch` returns 422 because branch content is not processed. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/card`
        """
        return self._send(OPERATIONS["Files_card"], path_params={"space_id": space_id}, query={"path": path}, headers={}, options=options)

    def files_content_url(self, *, space_id: types.SpaceRef, path: types.Path, version: types.Id | None = None, snapshot: types.SnapshotRef | None = None, as_of: str | datetime | None = None, expires_in: int | None = None, options: RequestOptions | None = None) -> types.ContentUrl:
        """`GET /v2/entries/{entry_id}/content-url` for the file at `path`, for the version a `snapshot` pinned, or for the file that was at the path at `as_of` (same rules as `GET files`). `branch` returns 422: branch bytes have no direct download yet. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/content-url`
        """
        return self._send(OPERATIONS["Files_contentUrl"], path_params={"space_id": space_id}, query={"path": path, "version": version, "snapshot": snapshot, "as_of": as_of, "expires_in": expires_in}, headers={}, options=options)

    def files_delete(self, *, space_id: types.SpaceRef, path: types.Path, branch: types.BranchRef | None = None, if_match: str | None = None, options: RequestOptions | None = None) -> types.FileDeletion | types.BranchFileDeletion:
        """Move a file to the trash: the editor role and `knowledge:write` are enough. `restore` in `tree/operations` brings
        it back. A second delete returns 404; `files/batch` takes `Idempotency-Key` when a retry must tell the two apart.
        A directory returns 404: use `tree/operations`. With `branch` the file is hidden on that branch and main is
        untouched.
        
        `DELETE /v2/spaces/{space_id}/files`
        """
        return self._send(OPERATIONS["Files_delete"], path_params={"space_id": space_id}, query={"path": path, "branch": branch}, headers={"If-Match": if_match}, options=options)

    def files_diff(self, *, space_id: types.SpaceRef, path: types.Path, from_: types.Id, to: types.Id | None = None, options: RequestOptions | None = None) -> types.VersionDiff:
        """`GET /v2/entries/{entry_id}/diff` for the file at `path`. A branch has its own `diff`, so `branch` here returns 422. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/diff`
        """
        return self._send(OPERATIONS["Files_diff"], path_params={"space_id": space_id}, query={"path": path, "from": from_, "to": to}, headers={}, options=options)

    def files_head(self, *, space_id: types.SpaceRef, path: types.Path, branch: types.BranchRef | None = None, snapshot: types.SnapshotRef | None = None, as_of: str | datetime | None = None, options: RequestOptions | None = None) -> RawResponse:
        """The headers of the latest version, of the file on a `branch`, of the version a `snapshot` pinned, or of the file that was at the path at `as_of`, with `Content-Type` and `Content-Length`. No body. Needs `knowledge:read`.
        
        `HEAD /v2/spaces/{space_id}/files`
        """
        return self._send(OPERATIONS["Files_head"], path_params={"space_id": space_id}, query={"path": path, "branch": branch, "snapshot": snapshot, "as_of": as_of}, headers={}, options=options)

    def files_lineage(self, *, space_id: types.SpaceRef, path: types.Path, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Lineage:
        """`GET /v2/entries/{entry_id}/lineage` for the file at `path`. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/lineage`
        """
        return self._send(OPERATIONS["Files_lineage"], path_params={"space_id": space_id}, query={"path": path, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def files_patch(self, *, space_id: types.SpaceRef, path: types.Path, body: types.FilePatchRequest, branch: types.BranchRef | None = None, session_id: str | None = None, message: str | None = None, idempotency_key: types.IdempotencyKey | None = None, if_match: str | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.FileWrite | types.BranchFileWrite | types.ProposalReceipt:
        """Apply text edits. An `old_text` that matches nowhere returns 422 `edit_no_match`, and one that matches more than once without `replace_all` returns 422 `edit_ambiguous`; neither creates a version. `Prefer: handling=proposal` works as on `PUT`: the edits apply to the latest version and the whole result is proposed. Needs `knowledge:write`.
        
        `PATCH /v2/spaces/{space_id}/files`
        """
        return self._send(OPERATIONS["Files_patch"], path_params={"space_id": space_id}, query={"path": path, "branch": branch, "session_id": session_id, "message": message}, headers={"Idempotency-Key": idempotency_key, "If-Match": if_match, "Prefer": prefer}, body=body, options=options)

    def files_read(self, *, space_id: types.SpaceRef, path: types.Path, branch: types.BranchRef | None = None, snapshot: types.SnapshotRef | None = None, as_of: str | datetime | None = None, view: types.FileView | None = None, version: types.Id | None = None, offset: int | None = None, max_chars: int | None = None, range: str | None = None, if_range: str | None = None, if_none_match: str | None = None, options: RequestOptions | None = None) -> RawResponse:
        """`view=raw` (default) returns bytes, `meta` the Entry, the rest a content view. `version` picks an older version,
        except with `meta`. A directory returns 404: use `tree`. `text` on a text file works right after the write; other
        views return 404 `content_not_ready` until processing finishes. With `view=raw`, `Range` returns one byte range as
        206; a range outside the file returns 416 `range_not_satisfiable`. Several ranges or a `Range` the server cannot
        parse are ignored and return 200 with the whole file. With `branch`, a path the branch changed is served from the
        branch and everything else from main's latest; changed paths have `raw`, `meta`, and, for text files, `text`, and
        take no `version`.
        
        With `snapshot`, the file is read as the snapshot pinned it, even if it has since changed, moved, or gone to the
        trash; every view except `meta` works (`meta` returns 422 `view_not_available`), and the response carries
        `Mirabase-Snapshot-Id`.
        
        With `as_of`, the file that was at this path at that moment is read, at the version it had then; the response
        carries `Mirabase-As-Of` and `Mirabase-Path`. The version comes from the Entry's version history; the path and
        whether the file was in the trash come from the Space's change history, which is kept for 90 days, so an earlier
        `as_of` returns 422 `as_of_out_of_range` (by Entry id there is no such limit). 404 means nothing was at the path
        then, or what was there is not readable now (it is in the trash, purged, or outside your `read_root`). 409
        `as_of_unresolved` means a file that existed then has been moved or renamed since and its earlier path is not on
        record, so the answer for this path is unknown: read the Entry by id. Every view except `meta` works. The
        generated memory files are views of the present and do not take it.
        
        `/.mirabase/memory/MEMORY.md` is a generated, read-only view of this Space's memory for an Agent starting work.
        The same memories give the same bytes, so it is safe as a prompt-cache prefix. It is at most 2,000 tokens of text;
        when some memories do not fit, a line says how many were left out and where to list them. It only has `view=raw`,
        has no versions, is not listed in `tree`, and answers `If-None-Match` with 304. Writing to it returns 405
        `virtual_file`.
        
        On deployments with memory dreaming enabled, `MEMORY.md` has sections (rules and preferences, decisions and
        progress, facts), one memory per line ending in a reference such as `[m1]`, and a `References` table mapping each
        reference to a memory id; it holds what people wrote and confirmed distilled memories, up to 2,000 tokens, and its
        `ETag` starts with `mf2.`. A second generated file, `/.mirabase/memory/RECENT.md`, lists the memories written in
        this Space in the last 7 days, candidates included, newest first, with `[r1]` references (`ETag` prefix `rf1.`);
        it follows the same rules. Both show only memories you can see, so two callers can get different bytes. Elsewhere
        `RECENT.md` is a reserved path.
        
        503 `original_unavailable` means the stored bytes could not be read right now: retry later. Needs
        `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files`
        """
        return self._send(OPERATIONS["Files_read"], path_params={"space_id": space_id}, query={"path": path, "branch": branch, "snapshot": snapshot, "as_of": as_of, "view": view, "version": version, "offset": offset, "max_chars": max_chars}, headers={"Range": range, "If-Range": if_range, "If-None-Match": if_none_match}, options=options)

    def files_revert(self, *, space_id: types.SpaceRef, path: types.Path, body: types.RevertRequest, idempotency_key: types.IdempotencyKey | None = None, if_match: str | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.Entry:
        """`POST /v2/entries/{entry_id}/revert` for the file at `path`: write the content of an older version as a new version. Without `If-Match`, the last write wins; reverting to the latest version creates no new version. The response carries the new `ETag`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/files/revert`
        """
        return self._send(OPERATIONS["Files_revert"], path_params={"space_id": space_id}, query={"path": path}, headers={"Idempotency-Key": idempotency_key, "If-Match": if_match, "Prefer": prefer}, body=body, options=options)

    def files_versions(self, *, space_id: types.SpaceRef, path: types.Path, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Version]:
        """`GET /v2/entries/{entry_id}/versions` for the file at `path`: its versions, newest first. Main only: `branch` returns 422 because a branch has no versions. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/files/versions`
        """
        return self._send(OPERATIONS["Files_versions"], path_params={"space_id": space_id}, query={"path": path, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def files_write(self, *, space_id: types.SpaceRef, path: types.Path, body: bytes, branch: types.BranchRef | None = None, mode: Literal["644", "755"] | None = None, session_id: str | None = None, occurred_at: str | datetime | None = None, metadata: str | None = None, memory_exclude: bool | None = None, message: str | None = None, base_version_id: types.Id | None = None, idempotency_key: types.IdempotencyKey | None = None, if_match: str | None = None, prefer: str | None = None, if_none_match: str | None = None, content_type: str | None = None, options: RequestOptions | None = None) -> types.FileWrite | types.BranchFileWrite | types.ProposalReceipt:
        """Create or replace a file, at most 16 MiB. Returns 201 on create and 200 on update, both committed and readable.
        Without `If-Match`, the last write wins. The same bytes and media type return 200 with `version_created: false`.
        An Agent changing a file it does not own needs `write_mode: direct`, or the request returns 403
        `proposal_required`; with `Prefer: handling=proposal`, the write becomes a proposal instead and returns 202 with
        `Preference-Applied: handling=proposal`, and the file does not change until a reviewer approves it. `If-Match`
        still applies, and identical content still returns 200. A member with a `write_root` gets 403 `outside_write_root`
        for a path outside it. A busy Space returns 409 `space_busy` with `Retry-After`. With `branch` the bytes land on
        the branch: no version, no processing, no `writes` until a merge, and the response is `DevBranchFileWrite`. A
        write that becomes a proposal cannot carry `occurred_at`, `metadata`, or `memory_exclude` (returns 422). An author
        holds at most 100 open proposals in a Space; one more returns 409 `too_many_open_proposals`. A branch holds at
        most `branch_paths` paths (`GET /v2/limits`); a write that would exceed it returns 409 `branch_too_large`. Needs
        `knowledge:write`.
        
        `PUT /v2/spaces/{space_id}/files`
        """
        return self._send(OPERATIONS["Files_write"], path_params={"space_id": space_id}, query={"path": path, "branch": branch, "mode": mode, "session_id": session_id, "occurred_at": occurred_at, "metadata": metadata, "memory_exclude": memory_exclude, "message": message, "base_version_id": base_version_id}, headers={"Idempotency-Key": idempotency_key, "If-Match": if_match, "Prefer": prefer, "If-None-Match": if_none_match}, body=body, content_type=content_type, options=options)

    def forget_requests_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, space_id: types.SpaceRef | None = None, options: RequestOptions | None = None) -> types.Page[types.ForgetRequest]:
        """List the requests to forget that are in effect, newest first, each with the memories it retired. Users make them in conversations; on deployments that only record them (`MIRABASE_MEMORY_DIRECTIVES=report`) `memories` is always empty. A memory whose Entry you cannot see is left out. Needs `knowledge:read`.
        
        `GET /v2/forget-requests`
        """
        return self._send(OPERATIONS["ForgetRequests_list"], path_params={}, query={"cursor": cursor, "limit": limit, "space_id": space_id}, headers={}, options=options)

    def forget_requests_undo(self, *, request_id: types.Id, options: RequestOptions | None = None) -> types.ForgetRequestUndoReceipt:
        """Undo a request to forget: the memories it retired come back with the status they had, the request is withdrawn (ingesting the same conversation again does not bring it back), and masking stops. A memory another request in effect also covers stays retired; a memory whose sources are all in the trash comes back when they are restored. Recorded in the audit log as `memory.forget_request.undo`. A request that is not in effect, or that you cannot see, returns 404 `not_found`; a second undo returns 404. A request that retired memories outside your read scope returns 403 `forbidden`. Needs `memory:confirm`.
        
        `POST /v2/forget-requests/{request_id}/undo`
        """
        return self._send(OPERATIONS["ForgetRequests_undo"], path_params={"request_id": request_id}, query={}, headers={}, options=options)

    def identity_whoami(self, *, options: RequestOptions | None = None) -> types.Whoami:
        """The authenticated principal, the key in use, and the effective capabilities. Needs no capability, so a key that lost all of them can still see what it has left.
        
        `GET /v2/whoami`
        """
        return self._send(OPERATIONS["Identity_whoami"], path_params={}, query={}, headers={}, options=options)

    def ingest_ingest(self, *, space_id: types.SpaceRef, body: types.IngestRequest, idempotency_key: types.IdempotencyKey | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.IngestReceipt:
        """Add a source that has no path: each call creates one Entry. Ingesting the same text or URL twice creates two Entries; use `Idempotency-Key` for retries. A conversation batch identical to one already stored in the Space returns that batch's receipt with `deduplicated: true` instead of a second Entry. To get a conversation's memories in the same call, send `Prefer: wait=N; for=memories` (N at most 30): the response is held until the batch is distilled and carries `memory_changes`. If that takes longer, the response is the usual receipt with `memory.state: "pending"`; poll `GET /v2/entries/{entry_id}/processing?include=memory_changes`. A batch that will not be distilled answers at once; on `url` and `text` the preference waits as plain `wait` does, up to 10 seconds. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/ingest`
        """
        return self._send(OPERATIONS["Ingest_ingest"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key, "Prefer": prefer}, body=body, options=options)

    def jobs_cancel(self, *, job_id: types.Id, options: RequestOptions | None = None) -> types.Job:
        """Stop a job and return it as `GET /v2/jobs/{job_id}` reads it afterwards. Calling it again, or on a job that already finished, returns the job unchanged, so a retry needs no `Idempotency-Key`. A processing job: queued stages of its version stop, a running stage stops at its next check, and an unfinished version ends `failed` with `error.code: cancelled` (`POST /v2/entries/{entry_id}/reprocess` starts it again); a version that already finished stays as it is, but its summary, classification, memory, and cue steps still queued or running stop (a side-stage job then reads `cancelled`). A `cleanup`, `purge`, or `projection` job returns 409 `conflict`. A tree job (`tjb_`): a queued one ends `failed` with `error.code: cancelled` at once; a running one stops before its next chunk, so the response may still say `running` and you poll the job; while a chunk is committing the request can return 409 `space_busy` with `Retry-After`, and a retry goes through. Chunks already done stay done, as when the job fails for another reason. A dream (`drm_`) returns 409 `conflict`; undo it with `POST /v2/memory/dreams/{dream_id}/undo`. A job you cannot read is 404; a viewer gets 403, and a member with a write root gets 403 `outside_write_root` for an Entry outside it. Needs `knowledge:write`.
        
        `POST /v2/jobs/{job_id}/cancel`
        """
        return self._send(OPERATIONS["Jobs_cancel"], path_params={"job_id": job_id}, query={}, headers={}, options=options)

    def jobs_read(self, *, job_id: types.Id, options: RequestOptions | None = None) -> types.Job:
        """Read a job's status, progress, and result: a processing job from `ingest`, `reprocess`, or a purge, a tree job, or a dream. A tree job (`tjb_`) reports `progress` and `result` as it goes. A failed tree job keeps what it already did: a delete restores with `result.delete_batch_id`, a merge continues with another merge. On deployments with memory dreaming enabled, a dream (`drm_`) has `stage: memory.dream` and no `result`; its report is `GET /v2/memory/dreams/{dream_id}`. A finished processing job of a file version is deleted some time after the version was replaced, 30 days by default, and then returns 404 like an unknown id. Needs `knowledge:read`.
        
        `GET /v2/jobs/{job_id}`
        """
        return self._send(OPERATIONS["Jobs_read"], path_params={"job_id": job_id}, query={}, headers={}, options=options)

    def knowledge_aggregate(self, *, space_id: types.SpaceRef, entry_id: types.Id, body: types.KnowledgeAggregateRequest, options: RequestOptions | None = None) -> types.KnowledgeAggregateResult:
        """Computes a sum, count, average, maximum or minimum over a whole table of a document in this Space, with the
        operation, column and conditions given explicitly: the same exact arithmetic as the computed tables of context
        packs, over every data row, without a model. The result names the rows matched and the conditions used. A table
        or request that cannot be computed exactly is 422 `table_not_computable` with the reason; an unknown column is
        422 `validation_error`. It changes nothing, but takes a retrieval slot, like a search (429 `rate_limited` with
        `limit: "concurrency"` when none frees up). Only on deployments with the knowledge layer enabled; elsewhere 404.
        Needs `knowledge:read` and a Space you can see.
        
        `POST /v2/spaces/{space_id}/knowledge/tables/{entry_id}/aggregate`
        """
        return self._send(OPERATIONS["Knowledge_aggregate"], path_params={"space_id": space_id, "entry_id": entry_id}, query={}, headers={}, body=body, options=options)

    def knowledge_entities(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.KnowledgeEntityPage:
        """The entities the facts of a Space name, such as people, places and products: each with how many of your facts
        name it and when their evidence was first and last observed. Built from the facts distillation already wrote; no
        model is called. An entity is listed only when you can read at least one of its facts, and its counts and dates
        cover only those. Paged with `cursor`; a `cursor` from another list is 422 `validation_error`. A console session
        may list entities; it takes a retrieval slot, like the map. Only on deployments with the knowledge layer enabled;
        elsewhere 404. Needs `knowledge:read` and a Space you can see.
        
        `GET /v2/spaces/{space_id}/knowledge/entities`
        """
        return self._send(OPERATIONS["Knowledge_entities"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def knowledge_entity(self, *, entity_id: types.Id, space_id: types.Id | None = None, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.KnowledgeEntityDetail:
        """One entity with the facts you can read that name it, each with its quote and source. With `space_id`, only facts
        of that Space. An entity none of whose facts you can read is 404 `not_found`, the same as one that does not exist.
        Facts are paged with `cursor`. A console session may read an entity. Only on deployments with the knowledge layer
        enabled; elsewhere 404. Needs `knowledge:read`.
        
        `GET /v2/knowledge/entities/{entity_id}`
        """
        return self._send(OPERATIONS["Knowledge_entity"], path_params={"entity_id": entity_id}, query={"space_id": space_id, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def knowledge_get(self, *, item_id: str, view: Literal["summary", "evidence"] | None = None, window: int | None = None, budget_tokens: int | None = None, options: RequestOptions | None = None) -> types.KnowledgeItemDetail:
        """One knowledge item by id. A fact with `view=evidence` lists every quote behind it: the file, the version,
        `char_start` and `char_end` (code points, usable as `offset` with `view=text`), and up to `window` characters
        around the quote; quotes that do not fit in `budget_tokens` are left out (`truncated`). The text around a quote is
        masked by forget requests in effect, as search masks a passage: a sentence a user asked to forget is replaced by a
        placeholder, and a sentence cut off at the edge of the text read is left out while a request is in effect.
        `view=evidence` takes a retrieval slot, like a search (429 `rate_limited` with `limit: "concurrency"` when none
        frees up). A console session may read an item, which counts against the plan's read rate; its evidence has the
        quotes and their places but no text around them (`window` is 0, and the window fields are absent). A table lists
        its column types when it can be aggregated; reading a table item takes a retrieval slot, like the aggregate. An attention item is the
        document's current state. `view` and `window` apply to facts only (422 `validation_error` otherwise). An item you
        cannot read, or one that no longer exists or needs attention, is 404 `not_found`. Only on deployments with the
        knowledge layer enabled; elsewhere 404. Needs `knowledge:read`.
        
        `GET /v2/knowledge/items/{item_id}`
        """
        return self._send(OPERATIONS["Knowledge_get"], path_params={"item_id": item_id}, query={"view": view, "window": window, "budget_tokens": budget_tokens}, headers={}, options=options)

    def knowledge_items(self, *, space_id: types.SpaceRef, type: str | None = None, q: str | None = None, query: str | None = None, figures: bool | None = None, kind: str | None = None, topic: str | None = None, sort: Literal["sources", "recent"] | None = None, cursor: types.Cursor | None = None, limit: int | None = None, budget_tokens: int | None = None, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.KnowledgeItemPage:
        """Knowledge items of a Space. `type=fact` (default) lists document facts, each one statement merged across the files
        that state it, with how many files and independent sources state it, a quote and its dates; `table` lists tables;
        `attention` lists documents that need attention (`attention:<kind>` one kind). `q` matches words literally;
        `figures=true` keeps facts that carry a number; `topic` keeps the facts of one topic of the map and adds each
        fact's readable source `files` (an unknown topic, or one with no fact you can read, lists none). Items are paged with `cursor`, and whole items are left out to
        stay within `budget_tokens` (`truncated`). With `query` the items are found by meaning instead: this runs one
        search (`POST /v2/retrieval/search`: the same retrieval slot, limits and trace, and it is charged as a search),
        maps each hit to the facts it carries, its table, or else the passage itself (`type: "passage"`), and returns
        them in retrieval order, not paged. Without `query` this call never answers 402. `query` with `q`, `topic`,
        `cursor`, `sort` or `type=attention` is 422 `validation_error`; a `cursor` from another query is 422. A console
        session may list items but not use `query` (403 `api_key_required`); its lists count against the plan's read rate.
        Only on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read` and a Space you can
        see.
        
        `GET /v2/spaces/{space_id}/knowledge/items`
        """
        return self._send(OPERATIONS["Knowledge_items"], path_params={"space_id": space_id}, query={"type": type, "q": q, "query": query, "figures": figures, "kind": kind, "topic": topic, "sort": sort, "cursor": cursor, "limit": limit, "budget_tokens": budget_tokens}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def knowledge_map(self, *, space_id: types.SpaceRef, view: Literal["compact", "full"] | None = None, budget_tokens: int | None = None, if_none_match: str | None = None, options: RequestOptions | None = None) -> types.KnowledgeMap:
        """The knowledge map of a Space: its sources (files and independent sources), document facts, tables with their
        columns, what needs attention, and `coverage`, how far fact extraction has got. Every count covers only what you
        can read, and is read when you ask: nothing is generated and no model is called. `map_id` is a digest of the map
        and its `ETag`: send it as `If-None-Match` to get 304 while the map is the same. On deployments that group sources
        into topics, `topics` lists them; a topic's name is system-generated unless `label_source` is `owner`, and is not
        a statement of any source. When the map does not fit in `budget_tokens`, tables, then topic descriptions, then
        folders, then topics, then kinds are left out, `truncated` is true and `next` says where to read the rest. The
        same map is the file `/.mirabase/knowledge/INDEX.md` as Markdown. Task records (files at
        `.mirabase/tasks/<yyyy-mm>/task_<id>.md` written as records, so excluded from memory) are system files and never
        part of the map, its items or its topics; any other file in such a directory is an ordinary source. A console
        session may read the map; it counts against the plan's read rate and takes a retrieval slot, like a search. Only
        on deployments with the knowledge layer enabled; elsewhere 404. Needs `knowledge:read` and a Space you can see.
        
        `GET /v2/spaces/{space_id}/knowledge`
        """
        return self._send(OPERATIONS["Knowledge_map"], path_params={"space_id": space_id}, query={"view": view, "budget_tokens": budget_tokens}, headers={"If-None-Match": if_none_match}, options=options)

    def management_keys_create(self, *, body: types.CreateManagementKeyRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.IssuedManagementKey:
        """Create a management key. Only the account Owner can, signed in as a person: a console session or an OIDC sign-in,
        or the root key on a deployment without either. Any other key returns 403 `forbidden`, a management key and a
        root key with fewer capabilities than the Owner included. The key cannot outlive the root key that creates it.
        
        The token starts with `mb_manage_` and is returned once: it cannot be shown again or rotated. An account has at
        most five live ones (409 `management_key_limit_reached`). The key stops working when its Owner is no longer the
        account's Owner. With `Idempotency-Key`, a repeated request returns the same key without `token`. Needs no
        capability.
        
        `POST /v2/management-keys`
        """
        return self._send(OPERATIONS["ManagementKeys_create"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def management_keys_list(self, *, options: RequestOptions | None = None) -> types.ManagementKeyList:
        """The account's management keys, live ones first, then the most recently created; at most 100. Never a token. The account Owner only; a management key sees itself. Needs no capability.
        
        `GET /v2/management-keys`
        """
        return self._send(OPERATIONS["ManagementKeys_list"], path_params={}, query={}, headers={}, options=options)

    def management_keys_revoke(self, *, key_id: types.Id, revoke_issued_keys: bool | None = None, options: RequestOptions | None = None) -> types.RevokedManagementKey:
        """Revoke a management key. The keys it issued belong to your Agents and keep working, unless `revoke_issued_keys=true`. The account Owner can revoke any of them, with a key that has all of the Owner's capabilities or signed in; a management key can revoke itself. Repeating the request is safe. Needs no capability.
        
        `DELETE /v2/management-keys/{key_id}`
        """
        return self._send(OPERATIONS["ManagementKeys_revoke"], path_params={"key_id": key_id}, query={"revoke_issued_keys": revoke_issued_keys}, headers={}, options=options)

    def mcp_handshake(self, *, toolsets: str | None = None, options: RequestOptions | None = None) -> types.McpHandshake:
        """MCP handshake over Streamable HTTP. `Accept: text/event-stream` alone returns 405: this service does not push. Needs no capability of its own: `tools` lists only the tools the key's capabilities allow.
        
        `GET /mcp`
        """
        return self._send(OPERATIONS["Mcp_handshake"], path_params={}, query={"toolsets": toolsets}, headers={}, options=options)

    def mcp_rpc(self, *, body: bytes, toolsets: str | None = None, content_type: str | None = None, options: RequestOptions | None = None) -> str:
        """The MCP JSON-RPC endpoint. A request is rate limited as a read, and each tool call is then
        limited as the `/v2` request it makes, so one tool call uses two tokens.
        Needs no capability of its own: each tool checks the capability it needs, and `tools/list` lists only the
        tools the key's capabilities allow.
        
        `x-mirabase-mcp-tools` on this operation lists every tool as `tools/list` returns it: `name`, `title`,
        `description`, `annotations`, `inputSchema`, and, for the read-only tools with a stable result, `outputSchema`.
        A tool with `feature` exists only on deployments that enable that feature.
        
        A management key made with `agent_use` gets the seven tools of `x-mirabase-mcp-manage-tools` here instead, and
        none of the others. A management key without it gets 403 `management_key_route_unavailable`.
        
        Supported protocol versions are `2025-11-25`, `2025-06-18`, `2025-03-26`, and `2024-11-05`. `initialize` uses the
        version the client asks for when it is supported, otherwise `2025-11-25`. Later requests follow the
        `MCP-Protocol-Version` header: without it a request is treated as `2025-03-26`, and an unsupported version
        returns 400 with JSON-RPC error `-32000`. From `2025-06-18`, `tools/list` includes `outputSchema` and a
        successful call of such a tool also returns `structuredContent`. Arguments that do not match `inputSchema` return
        JSON-RPC error `-32602` before `2025-11-25`, and from `2025-11-25` a tool result with `isError: true` and code
        `validation_error`.
        
        `POST /mcp`
        """
        return self._send(OPERATIONS["Mcp_rpc"], path_params={}, query={"toolsets": toolsets}, headers={}, body=body, content_type=content_type, options=options)

    def mcp_toolsets_full_handshake(self, *, toolsets: str | None = None, options: RequestOptions | None = None) -> types.McpHandshake:
        """MCP handshake of the full toolset. Same as `GET /mcp` for an API key. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
        
        `GET /mcp/full`
        """
        return self._send(OPERATIONS["McpToolsets_fullHandshake"], path_params={}, query={"toolsets": toolsets}, headers={}, options=options)

    def mcp_toolsets_full_rpc(self, *, body: bytes, toolsets: str | None = None, content_type: str | None = None, options: RequestOptions | None = None) -> str:
        """The MCP JSON-RPC endpoint with the full toolset of `x-mirabase-mcp-tools` on `POST /mcp`. Same rules as `POST /mcp`. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
        
        `POST /mcp/full`
        """
        return self._send(OPERATIONS["McpToolsets_fullRpc"], path_params={}, query={"toolsets": toolsets}, headers={}, body=body, content_type=content_type, options=options)

    def mcp_toolsets_lean_handshake(self, *, options: RequestOptions | None = None) -> types.McpHandshake:
        """MCP handshake of the lean toolset. Same rules as `GET /mcp`. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
        
        `GET /mcp/lean`
        """
        return self._send(OPERATIONS["McpToolsets_leanHandshake"], path_params={}, query={}, headers={}, options=options)

    def mcp_toolsets_lean_rpc(self, *, body: bytes, content_type: str | None = None, options: RequestOptions | None = None) -> str:
        """The MCP JSON-RPC endpoint with the lean toolset: `mira_search`, `mira_read`, `mira_save`, `mira_forget`,
        `mira_list_spaces` and `mira_history`, listed in `x-mirabase-mcp-lean-tools`. Protocol negotiation, rate limits, and error results are
        those of `POST /mcp`. Every lean tool declares `outputSchema`, so from `2025-06-18` a successful call also returns
        `structuredContent`. `mira_save` requires `kind`. Needs no capability of its own: each tool checks the capability it
        needs. Exists only where the deployment enables the MCP toolsets (they are on by default); elsewhere the path answers 404 and `/llms.txt` does not list it.
        
        `POST /mcp/lean`
        """
        return self._send(OPERATIONS["McpToolsets_leanRpc"], path_params={}, query={}, headers={}, body=body, content_type=content_type, options=options)

    def memories_correct(self, *, memory_id: types.Id, body: types.CorrectMemoryRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Memory:
        """Replace a memory with what you say instead. Needs `memory:confirm`. The old one is closed and does not come back. A distilled fact or a memory written as an Entry is replaced by a new memory Entry in the same Space, which only the Space owner or an Agent can write, so the response has a new `id`; `supersedes` names the old one. An account memory is replaced by another account memory. A memory written as an Entry that was already replaced returns 409 `memory_superseded`.
        
        `POST /v2/memories/{memory_id}/correct`
        """
        return self._send(OPERATIONS["Memories_correct"], path_params={"memory_id": memory_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memories_create(self, *, body: types.CreateMemoryRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Memory:
        """Write a memory that is already confirmed. `account` needs `memory:confirm`. `project` needs `memory:confirm` and `knowledge:write`, and a person must own the Space (an Agent in `proposal` mode cannot write `project`). `agent` needs `knowledge:write` and an Agent key, and writes that Agent's own memory. To propose candidate memories rather than write confirmed ones, ingest a conversation. A `project` or `agent` memory whose `text` matches a current memory of the same Space, scope, and `kind` is not written twice: the endpoint returns 200 with the existing memory (and pins it if you sent `pinned: true`). A statement worded differently is a new memory; for `project`, the answer then lists the close memories that also count (`similar`).
        
        `POST /v2/memories`
        """
        return self._send(OPERATIONS["Memories_create"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memories_forget(self, *, memory_id: types.Id, mode: Literal["forget", "erase"] | None = None, options: RequestOptions | None = None) -> types.MemoryForgetReceipt:
        """Forget a memory, or erase it with `mode=erase`. A distilled fact needs `knowledge:write` and the editor role in the Space; a memory written as an Entry needs `knowledge:write`; an account memory needs `memory:confirm`. By default (`mode=forget`) the memory is hidden at once from lists, reads by id, search, context packs, answers, `MEMORY.md` and MCP, and kept for 30 days (`erases_at` in the receipt): `GET /v2/memories?status=forgotten` lists it and `POST /v2/memories/{memory_id}/restore` brings it back until then; after that what the forget hid is erased as with `mode=erase`, also when its source Entry is in the trash by then. The same sentence distilled from other Entries of the Space that you can read, and the older wordings it replaced, are hidden with it; copies in Entries outside your read scope are left as they are; while it is forgotten, distilling its source again does not write it back under any id or wording. `mode=erase` removes the text for good, from a memory in effect or a forgotten one: it does not return when its source is republished, restored, edited, or moved, the same sentence is not distilled again in that Space, and nothing restores it. An account memory is always erased (`status: "erased"` with `mode=erase`; for compatibility the default mode reports `status: "forgotten"` with `restorable: false`). Erasing it waits up to 5 seconds for another erase in the same tenant; past that the call returns 409 `operation_in_progress` (`retryable: true`), although the memory is already hidden; calling again then finishes the erase instead of returning 404. The source Entry is untouched in both modes. Before this release `DELETE` always erased; send `mode=erase` to keep that behaviour (deletion requests that must remove the text at once). A second call on the same memory returns 404 `not_found`, except `mode=erase` on a forgotten one. A request to forget that keeps memories retired returns 409 `conflict`: undo it with `POST /v2/forget-requests/{request_id}/undo`, which restores them. To keep an Entry from being distilled at all, set `memory_exclude` on it.
        
        `DELETE /v2/memories/{memory_id}`
        """
        return self._send(OPERATIONS["Memories_forget"], path_params={"memory_id": memory_id}, query={"mode": mode}, headers={}, options=options)

    def memories_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, scope: types.MemoryScope | None = None, space_id: types.SpaceRef | None = None, status: types.MemoryStatus | None = None, kind: str | None = None, entry_id: types.Id | None = None, q: str | None = None, as_of: str | datetime | None = None, options: RequestOptions | None = None) -> types.MemoryPage:
        """List memories, newest first. Without `status` you get `candidate` and `confirmed`; ask for `rejected`, `superseded` or `forgotten` by name (`forgotten` lists what `POST /v2/memories/{memory_id}/restore` can bring back, and needs `knowledge:write` and `memory:confirm` as well). Account memory is listed for its owner only, and not when `space_id` is set. Requesting `scope=account` as an Agent or with a narrowed key returns 403. On deployments with memory dreaming enabled, distilled memories that say the same sentence are listed once per group (`group_id`, `sources`), and pages count groups. With `as_of` the list is the project and agent memories as they stood at that moment: recorded by then, from a source that was not in the trash then, with the status they had (a memory corrected or rejected since reads as it was before; one confirmed since reads as confirmed, because reviews carry no time) and only the `valid_to` and `replaced_by` known then. It is a filter over what the list returns without it: a forgotten memory, and a memory retired because its source was edited, excluded or withdrawn, or whose wording was rewritten after that moment, is not returned. Account memories have no history: `scope=account` with `as_of` returns 422. The history of memories is kept for 90 days; an earlier moment returns 422 `as_of_out_of_range`. A page that takes longer than about five seconds to read returns 504 `deadline_exceeded`: narrow the list with `q`, `kind`, `status` or `entry_id`, or retry later. Needs `knowledge:read`; `status=forgotten` also needs `knowledge:write` and `memory:confirm`.
        
        `GET /v2/memories`
        """
        return self._send(OPERATIONS["Memories_list"], path_params={}, query={"cursor": cursor, "limit": limit, "scope": scope, "space_id": space_id, "status": status, "kind": kind, "entry_id": entry_id, "q": q, "as_of": as_of}, headers={}, options=options)

    def memories_provenance(self, *, memory_id: types.Id, options: RequestOptions | None = None) -> types.MemoryProvenance:
        """The Entry versions a memory rests on, with quotes where there are any. Needs `knowledge:read`.
        
        `GET /v2/memories/{memory_id}/provenance`
        """
        return self._send(OPERATIONS["Memories_provenance"], path_params={"memory_id": memory_id}, query={}, headers={}, options=options)

    def memories_read(self, *, memory_id: types.Id, as_of: str | datetime | None = None, options: RequestOptions | None = None) -> types.Memory:
        """Read one memory. A distilled fact's id contains `:`, so percent-encode it in the path. A memory you cannot see returns 404 `not_found`, the same as one that does not exist. With `as_of` the memory is read as it stood at that moment, by the rules of the list (the response carries `Mirabase-As-Of`); one that was not held then returns 404, and an account memory returns 422 (`as_of_not_supported` under the `2026-12` contract of reads at a moment, `validation_error` before). Needs `knowledge:read`.
        
        `GET /v2/memories/{memory_id}`
        """
        return self._send(OPERATIONS["Memories_read"], path_params={"memory_id": memory_id}, query={"as_of": as_of}, headers={}, options=options)

    def memories_restore(self, *, memory_id: types.Id, options: RequestOptions | None = None) -> types.MemoryRestoreReceipt:
        """Bring back a memory forgotten with `DELETE /v2/memories/{memory_id}`, with what was forgotten with it: it is read, retrieved and used in context again, as it was. Needs what forgetting it needed (`knowledge:write`, the editor role in the Space with direct write mode for a distilled fact, the Space owner or the memory's author for a memory written as an Entry) and, for a project memory, `memory:confirm`; an Agent's own memory needs only `knowledge:write`. Only the memories within your read scope come back; any that a wider forget hid outside it stay forgotten for a caller who can read them. Who forgot does not matter: any caller with this access can restore a memory another principal or key forgot (account Owners and Admins see who forgot in `forgotten_by` of `GET /v2/memories?status=forgotten`). A memory that is not forgotten, or was erased, returns 404 `not_found`, as does a second restore. 409 `memory_held_by_forget_request`: a request to forget made in a conversation also covers it; undo that request first. 409 `memory_not_restorable`: its source was distilled again without it. A memory written as an Entry comes back only through this endpoint; `POST /v2/entries/{entry_id}/restore` on it returns 409 `memory_forgotten`.
        
        `POST /v2/memories/{memory_id}/restore`
        """
        return self._send(OPERATIONS["Memories_restore"], path_params={"memory_id": memory_id}, query={}, headers={}, options=options)

    def memories_review(self, *, memory_id: types.Id, body: types.ReviewMemoryRequest, options: RequestOptions | None = None) -> types.Memory:
        """Review a candidate memory. Needs `memory:confirm`. `confirm` makes it `confirmed`, so retrieval uses it; `reject` makes it `rejected`, and the same sentence is not distilled again in that Space. Repeating a decision returns the memory unchanged; the opposite decision returns 409 `memory_already_reviewed` (`conflict` on an account memory). To remove a confirmed memory, forget it.
        
        `POST /v2/memories/{memory_id}/review`
        """
        return self._send(OPERATIONS["Memories_review"], path_params={"memory_id": memory_id}, query={}, headers={}, body=body, options=options)

    def memories_undo(self, *, memory_id: types.Id, options: RequestOptions | None = None) -> types.MemoryUndoReceipt:
        """Take back a memory you wrote or a correction you made, within 30 minutes. Needs `memory:confirm`. Call it on the new memory: it is erased and what it replaced comes back in `restored`. After the 30-minute window or once another memory has superseded it, the endpoint returns 409 (`undo_window_expired` or `memory_superseded` on a memory written as an Entry, `conflict` on an account memory). Calling undo on a distilled fact returns 409 `undo_not_applicable`: nobody wrote it; to take back a forget, use `POST /v2/memories/{memory_id}/restore`. Undoing a memory written as an Entry a second time returns 404, because the first undo erased it.
        
        `POST /v2/memories/{memory_id}/undo`
        """
        return self._send(OPERATIONS["Memories_undo"], path_params={"memory_id": memory_id}, query={}, headers={}, options=options)

    def memories_update(self, *, memory_id: types.Id, body: types.UpdateMemoryRequest, options: RequestOptions | None = None) -> types.Memory:
        """Pin or unpin a memory written as an Entry, or set `valid_to` to close a distilled fact or an account memory. Sending a field that does not apply to this memory type returns 422. Updating a candidate memory returns 409 (`memory_pending_review` on a distilled fact, `conflict` on an account memory); review it first. Needs `knowledge:write` for a Space memory, or `memory:confirm` for an account memory.
        
        `PATCH /v2/memories/{memory_id}`
        """
        return self._send(OPERATIONS["Memories_update"], path_params={"memory_id": memory_id}, query={}, headers={}, body=body, options=options)

    def memory_dreams_actions(self, *, dream_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.DreamAction]:
        """The changes a dream made, in order, limited to memories whose source you can see. Needs `knowledge:read`. Only on
        deployments with memory dreaming enabled; elsewhere 404.
        
        `GET /v2/memory/dreams/{dream_id}/actions`
        """
        return self._send(OPERATIONS["MemoryDreams_actions"], path_params={"dream_id": dream_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def memory_dreams_judgments(self, *, dream_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.DreamJudgment]:
        """Every pair of memories this dream asked a model to compare, oldest first: proposals it wrote, judgments it only
        recorded (the `shadow` setting), and ones it `discarded` (they keep no text, only the reason). Needs
        `knowledge:read`; you see a judgment only when you can see the source of every member. Only on deployments with
        memory dreaming enabled; elsewhere 404.
        
        `GET /v2/memory/dreams/{dream_id}/judgments`
        """
        return self._send(OPERATIONS["MemoryDreams_judgments"], path_params={"dream_id": dream_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def memory_dreams_list(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, scope: types.DreamScope | None = None, status: types.DreamStatus | None = None, options: RequestOptions | None = None) -> types.Page[types.Dream]:
        """Dreams of this Space, newest first. Needs `knowledge:read` and a Space you can see; an `agent` dream is listed only
        for that Agent and the Space owner. Only on deployments with memory dreaming enabled; elsewhere 404.
        
        `GET /v2/spaces/{space_id}/memory/dreams`
        """
        return self._send(OPERATIONS["MemoryDreams_list"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit, "scope": scope, "status": status}, headers={}, options=options)

    def memory_dreams_read(self, *, dream_id: types.Id, options: RequestOptions | None = None) -> types.Dream:
        """One dream's report. Needs `knowledge:read`; returns 404 for a dream you cannot see. Only on deployments with
        memory dreaming enabled; elsewhere 404.
        
        `GET /v2/memory/dreams/{dream_id}`
        """
        return self._send(OPERATIONS["MemoryDreams_read"], path_params={"dream_id": dream_id}, query={}, headers={}, options=options)

    def memory_dreams_start(self, *, space_id: types.SpaceRef, idempotency_key: types.IdempotencyKey | None = None, body: types.StartDreamRequest | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Start a dream now, always as a job: returns 202 with `job_id` (the dream id) and `Location`; follow it with
        `GET /v2/jobs/{job_id}`. Dreams also run on their own when a scope has new memories. A dream checks each distilled
        memory's quotes against the current version of its source and marks the ones whose quotes are all gone as
        `dormant` (`quote_missing`); it never marks a memory a person confirmed this way (an approved candidate, or one
        distilled from a conversation ingested with `memory:confirm`), never brings back forgotten ones, and never crosses
        scopes. `status: "confirmed"` also covers distilled memories that took effect without review; only those get
        `quote_missing`. Then it looks for unused distilled memories (counted in `counts.dormancy_candidates`): under the
        Space setting `dormancy: "report"`, the default, it only reports them; under `apply` it marks them `dormant`
        (`unused`), and they wake up when served again. Rules and preferences are never marked `unused` (`quote_missing`
        still applies to them); memories a person confirmed are never marked. The `project` scope needs `knowledge:write`,
        `memory:confirm`, and editor, not an Agent in `proposal` mode (403 `proposal_required`), and no `write_root` or
        `read_root` in the Space (403 `outside_write_root`); an Agent key's own `agent` scope needs `knowledge:write` and
        editor. A delegated grant returns 403. One dream per scope runs at a time (409 `dream_run_in_flight`); with the
        Space setting `off`, returns 409 `dreaming_disabled`. Only on deployments with memory dreaming enabled; elsewhere
        404. The body can be left out, the same as `{}`.
        
        `POST /v2/spaces/{space_id}/memory/dreams`
        """
        return self._send(OPERATIONS["MemoryDreams_start"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memory_dreams_undo(self, *, dream_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.EmptyRequest | None = None, options: RequestOptions | None = None) -> types.Dream:
        """Take back what a finished dream did, action by action, and return its report; its open proposals become
        `withdrawn`, and approved `merge` and `supersede` proposals are reversed. The same rights as starting it. A memory
        that changed since (forgotten, confirmed, corrected, re-distilled, or taken over by a later dream) is left alone
        and counts in `conflict_skipped`; for an approved proposal, so does a change to the memory that stayed. A
        forgotten memory never comes back. Confirming does not block undoing an `unused` mark. `reported` actions changed
        nothing and are not undone. Later dreams do not redo an undone action on the same version of the memory (each
        reason on its own), and do not propose an undone pair again. Allowed until 30 days after the dream finished, or
        after its last approved proposal if that is later, or until three later dreams of the scope succeed after that
        moment, whichever comes first (409 `conflict` after); a dream still running returns 409 `dream_run_in_flight`;
        undoing it again returns the report. Only on deployments with memory dreaming enabled; elsewhere 404. Needs
        `knowledge:write`; the `project` scope also needs `memory:confirm`.
        
        `POST /v2/memory/dreams/{dream_id}/undo`
        """
        return self._send(OPERATIONS["MemoryDreams_undo"], path_params={"dream_id": dream_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memory_proposals_approve(self, *, proposal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.EmptyRequest | None = None, options: RequestOptions | None = None) -> types.MemoryProposal:
        """Carry out a `merge` or `supersede` proposal: `plan.close` is closed (status `superseded`), and so is any memory
        saying the same sentence in that scope; `plan.keep` stays, its text unchanged. A merge adds the closed memory's
        quotes to the kept memory's `provenance`; forgetting the kept memory then forgets what was merged into it. The
        sentence closed is not distilled again. Members are checked again first: if a member changed since the proposal
        was written, the proposal becomes `stale` and the request returns 409 `proposal_closed`, as for any proposal no
        longer open. A `conflict` or `promote` proposal returns 422: settle a conflict by correcting or forgetting one
        side, or reject it. The same rights as `reject`. Returns 409 `space_busy` while a source is being written. To take
        an approval back, undo the dream (`POST /v2/memory/dreams/{dream_id}/undo` says how long that is allowed). Only on
        deployments with memory dreaming enabled; elsewhere 404. Needs `knowledge:write`; the `project` scope also needs
        `memory:confirm`.
        
        `POST /v2/memory/proposals/{proposal_id}/approve`
        """
        return self._send(OPERATIONS["MemoryProposals_approve"], path_params={"proposal_id": proposal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memory_proposals_list(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, status: types.MemoryProposalStatus | None = None, dream_id: types.Id | None = None, options: RequestOptions | None = None) -> types.Page[types.MemoryProposal]:
        """Proposals of this Space, oldest first; `status` defaults to `open`, `dream_id` narrows to one dream. Needs
        `knowledge:read` and a Space you can see; a proposal is listed only when you can see the source of every member,
        and an `agent` proposal only for that Agent and the Space owner. Only on deployments with memory dreaming enabled;
        elsewhere 404.
        
        `GET /v2/spaces/{space_id}/memory/proposals`
        """
        return self._send(OPERATIONS["MemoryProposals_list"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit, "status": status, "dream_id": dream_id}, headers={}, options=options)

    def memory_proposals_read(self, *, proposal_id: types.Id, options: RequestOptions | None = None) -> types.MemoryProposal:
        """One proposal. Needs `knowledge:read`; returns 404 for a proposal you cannot see, or one whose members' sources you
        cannot all see. Only on deployments with memory dreaming enabled; elsewhere 404.
        
        `GET /v2/memory/proposals/{proposal_id}`
        """
        return self._send(OPERATIONS["MemoryProposals_read"], path_params={"proposal_id": proposal_id}, query={}, headers={}, options=options)

    def memory_proposals_reject(self, *, proposal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.EmptyRequest | None = None, options: RequestOptions | None = None) -> types.MemoryProposal:
        """Close the proposal without changing any memory; the same members are not proposed for the same change again. The
        same rights as undoing a dream of its scope: for the `project` scope `knowledge:write`, `memory:confirm`, and
        editor, not an Agent in `proposal` mode (403 `proposal_required`), and no `write_root` or `read_root` in the Space
        (403 `outside_write_root`); for an `agent` scope only that Agent. A delegated grant returns 403. A proposal that
        is no longer open returns 409 `proposal_closed`. Only on deployments with memory dreaming enabled; elsewhere 404.
        
        `POST /v2/memory/proposals/{proposal_id}/reject`
        """
        return self._send(OPERATIONS["MemoryProposals_reject"], path_params={"proposal_id": proposal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def memory_relations_graph(self, *, space_id: types.SpaceRef, body: types.MemoryGraphRequest, options: RequestOptions | None = None) -> types.MemoryGraph:
        """Walk the relations between a Space's memories from the memories you name and get the subgraph back: the memories
        reached and every relation between two of them. The rules are those of
        `GET /v2/memories/{memory_id}/related`: no model, nothing stored, every hop checked for what you can read, and no
        relation across Spaces or scopes. A walk that takes too long returns 504 `deadline_exceeded`: lower `depth` or
        `max_nodes`. To start from a question, run `POST /v2/retrieval/search` with
        `output: "memories"` and pass the ids. Needs `knowledge:read` and a Space you can see; a key with a
        `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on deployments with memory linking enabled;
        elsewhere 404.
        
        `POST /v2/spaces/{space_id}/memory/graph`
        """
        return self._send(OPERATIONS["MemoryRelations_graph"], path_params={"space_id": space_id}, query={}, headers={}, body=body, options=options)

    def memory_relations_related(self, *, memory_id: types.Id, relation: str | None = None, direction: types.MemoryRelationDirection | None = None, depth: int | None = None, limit: int | None = None, include: Literal["evidence"] | None = None, options: RequestOptions | None = None) -> types.RelatedMemories:
        """The memories related to one memory: the value it replaced or was replaced by, what was merged into it, and what
        rests on the same quote. No model is called and nothing is stored: a relation holds only while both memories are
        ones you can read now, so editing, trashing, purging or forgetting a source removes it from the next answer, and
        restoring the source brings it back. Every hop is checked like `GET /v2/memories/{memory_id}`; a memory you cannot
        read is never returned, counted or walked through. Relations stay inside one Space and one scope. Candidates and
        rejected memories have no relations, and neither do account memories or memories written as Entries: for those
        `data` is empty. 404 `not_found` for a memory you cannot read. A console session may read related memories; it
        counts against the plan's read rate and takes a retrieval slot. Needs `knowledge:read`; a key with a
        `metadata_scope` gets 403 `scoped_key_route_unavailable`. Only on deployments with memory linking enabled;
        elsewhere 404.
        
        `GET /v2/memories/{memory_id}/related`
        """
        return self._send(OPERATIONS["MemoryRelations_related"], path_params={"memory_id": memory_id}, query={"relation": relation, "direction": direction, "depth": depth, "limit": limit, "include": include}, headers={}, options=options)

    def memory_settings_read(self, *, space_id: types.SpaceRef, options: RequestOptions | None = None) -> types.MemorySettings:
        """The Space's memory consolidation setting. Needs `knowledge:read` and a Space you can see. Only on deployments with
        memory dreaming enabled; elsewhere 404.
        
        `GET /v2/spaces/{space_id}/memory/settings`
        """
        return self._send(OPERATIONS["MemorySettings_read"], path_params={"space_id": space_id}, query={}, headers={}, options=options)

    def memory_settings_update(self, *, space_id: types.SpaceRef, body: types.UpdateMemorySettingsRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.MemorySettings:
        """Only the Space owner, with `knowledge:manage`; a delegated grant returns 403. `off` stops dreams for the Space and
        undoes nothing already done. `dormancy` decides whether unused memories are only reported or marked dormant;
        switching back to `report` leaves existing marks (undo the dream to clear them). `d4` decides whether a dream
        compares memories with a model (`off`, the default, `shadow`, `propose`); `shadow` records judgments without
        proposing anything, and switching to `propose` proposes from recorded judgments without asking the model again. An
        empty body returns 422. Only on deployments with memory dreaming enabled; elsewhere 404.
        
        `PATCH /v2/spaces/{space_id}/memory/settings`
        """
        return self._send(OPERATIONS["MemorySettings_update"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def principals_create(self, *, body: types.CreatePrincipalRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Principal:
        """Create a principal. An Agent has its own ACL, memory, and audit identity. Requires `tenant_admin`. An account holds at most `tenant_principals` of them (`GET /v2/limits`); one more returns 409 `tenant_limit_reached`. Needs no capability.
        
        `POST /v2/principals`
        """
        return self._send(OPERATIONS["Principals_create"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def principals_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Principal]:
        """Principals of this tenant, ordered by id, removed ones included (`removed` is `true`). Requires `tenant_admin` and a key without Space restrictions. Needs no capability.
        
        `GET /v2/principals`
        """
        return self._send(OPERATIONS["Principals_list"], path_params={}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def principals_read(self, *, principal_id: types.Id, options: RequestOptions | None = None) -> types.PrincipalDetail:
        """Read one principal. For a removed Agent it also names the Spaces the Agent still owns, to whoever can transfer them. Requires `tenant_admin` and a key without Space restrictions. An id this tenant does not have returns 404 `not_found`. Needs no capability.
        
        `GET /v2/principals/{principal_id}`
        """
        return self._send(OPERATIONS["Principals_read"], path_params={"principal_id": principal_id}, query={}, headers={}, options=options)

    def principals_remove(self, *, principal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.RemovedPrincipal:
        """Remove an Agent: revoke its keys, take it out of every Space, and take its capabilities away, in one transaction.
        What it wrote stays, and its record stays, marked `removed`, so that history still names it. Spaces it owns are
        not deleted; the response counts them, `GET /v2/principals/{principal_id}` names them, and
        `POST /v2/spaces/{space_id}/transfer` gives one to a person, its default Space included.
        
        Only an Agent or an end user can be removed here, by the same callers who may revoke its keys: a `tenant_admin`
        under the account's ownership rules, or a management key. A person returns 403 `forbidden`. Repeating the request
        is safe. Needs no capability.
        
        `DELETE /v2/principals/{principal_id}`
        """
        return self._send(OPERATIONS["Principals_remove"], path_params={"principal_id": principal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def principals_update(self, *, principal_id: types.Id, body: types.UpdatePrincipalRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Principal:
        """Replace a principal's capabilities with `grant_capabilities` (what is not in the list is taken away), set or clear its `display_name`, or both; at least one is required. A key restricted to Spaces cannot call this. The change is written to the audit log. In an account with a team, an Admin acts by ownership: never on the Owner or another Admin; on another member, only to change capabilities or revoke keys, not to issue or rotate them; and only on the Agents and end users the Admin created. Anything else returns 403 `forbidden`, and a removed member can do none of this. Needs the `tenant_admin` role and no capability.
        
        `PATCH /v2/principals/{principal_id}`
        """
        return self._send(OPERATIONS["Principals_update"], path_params={"principal_id": principal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def profiles_read(self, *, space_id: types.SpaceRef, scope: Literal["project", "agent"] | None = None, sections: str | None = None, max_tokens: int | None = None, include: Literal["candidates"] | None = None, if_none_match: str | None = None, options: RequestOptions | None = None) -> types.Profile:
        """The profile of a Space: its standing memories about the person, grouped into sections. Nothing is generated and
        no model is called: every line is one memory you can read, so a line changes when its memory does. Edit, trash,
        purge or forget a source and the next read differs, with a new `etag`. To change a line use the memory endpoints
        on its `id`. Only what holds now is listed: a value replaced by a newer one appears under `replaces`, and dormant
        memories are left out. Statements of a sensitive category are listed, unlike in `MEMORY.md`. The profile describes the one person a Space is
        about; a Space holding several people's conversations mixes them. With `Accept: text/markdown` the same lines
        come back as Markdown with a reference table of memory ids, the text of the file
        `/.mirabase/memory/PROFILE.md`. A console session may read the profile (not the file); it counts against the plan's
        read rate. Needs `knowledge:read` and a Space you can see; a key with a `metadata_scope` gets 403
        `scoped_key_route_unavailable`. Only on deployments with memory profiles enabled; elsewhere 404.
        
        `GET /v2/spaces/{space_id}/profile`
        """
        return self._send(OPERATIONS["Profiles_read"], path_params={"space_id": space_id}, query={"scope": scope, "sections": sections, "max_tokens": max_tokens, "include": include}, headers={"If-None-Match": if_none_match}, options=options)

    def proposals_approve(self, *, proposal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.ApproveProposalRequest | None = None, options: RequestOptions | None = None) -> types.Proposal:
        """Write the proposed content as the file's new version, authored by the Agent. Reviewers only, and only inside their
        `write_root`. If the file has changed since the proposal was made, or is in the trash, it returns 409
        `proposal_conflict` with `current_version_id` and the proposal stays open, so the Agent must submit a new one. A
        proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
        
        `POST /v2/proposals/{proposal_id}/approve`
        """
        return self._send(OPERATIONS["Proposals_approve"], path_params={"proposal_id": proposal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def proposals_diff(self, *, proposal_id: types.Id, against: Literal["base", "latest"] | None = None, options: RequestOptions | None = None) -> types.VersionDiff:
        """Compare the proposed content with `base` (the default: the version the proposal was made from) or with the file's
        `latest`, to see what is left after the file moved on. Same shape as an Entry's `diff`. A file in the trash
        returns 404. Needs `knowledge:read`.
        
        `GET /v2/proposals/{proposal_id}/diff`
        """
        return self._send(OPERATIONS["Proposals_diff"], path_params={"proposal_id": proposal_id}, query={"against": against}, headers={}, options=options)

    def proposals_list(self, *, space_id: types.SpaceRef, status: types.ProposalStatus | None = None, entry_id: types.Id | None = None, author_id: types.Id | None = None, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Proposal]:
        """List the proposals in this Space that you can see, oldest first. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/proposals`
        """
        return self._send(OPERATIONS["Proposals_list"], path_params={"space_id": space_id}, query={"status": status, "entry_id": entry_id, "author_id": author_id, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def proposals_read(self, *, proposal_id: types.Id, options: RequestOptions | None = None) -> types.Proposal:
        """Read one proposal. Only its author and the Space's reviewers can see it; for anyone else it returns 404 `not_found`. Needs `knowledge:read`.
        
        `GET /v2/proposals/{proposal_id}`
        """
        return self._send(OPERATIONS["Proposals_read"], path_params={"proposal_id": proposal_id}, query={}, headers={}, options=options)

    def proposals_reject(self, *, proposal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.EmptyRequest | None = None, options: RequestOptions | None = None) -> types.Proposal:
        """Close the proposal without changing the file. Reviewers only. A proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
        
        `POST /v2/proposals/{proposal_id}/reject`
        """
        return self._send(OPERATIONS["Proposals_reject"], path_params={"proposal_id": proposal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def proposals_withdraw(self, *, proposal_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, body: types.EmptyRequest | None = None, options: RequestOptions | None = None) -> types.Proposal:
        """Close a proposal you authored. A proposal that is no longer open returns 409 `proposal_closed`. Needs `knowledge:write`.
        
        `POST /v2/proposals/{proposal_id}/withdraw`
        """
        return self._send(OPERATIONS["Proposals_withdraw"], path_params={"proposal_id": proposal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def request_logs_get(self, *, log_id: types.Id, options: RequestOptions | None = None) -> types.RequestLog:
        """One request log. 404 `not_found` once it is past the retention period. Requires `tenant_admin`, and a key without Space or metadata restrictions. Needs `knowledge:manage`.
        
        `GET /v2/request-logs/{log_id}`
        """
        return self._send(OPERATIONS["RequestLogs_get"], path_params={"log_id": log_id}, query={}, headers={}, options=options)

    def request_logs_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, status_class: Literal["2xx", "3xx", "4xx", "5xx"] | None = None, route: str | None = None, key_id: types.Id | None = None, error_code: str | None = None, client: types.RequestClient | None = None, auth: Literal["api_key", "console", "token"] | None = None, since: str | datetime | None = None, until: str | datetime | None = None, request_id: str | None = None, trace_id: str | None = None, options: RequestOptions | None = None) -> types.RequestLogPage:
        """Recent API requests of the account, newest first: method, route, status, error code, latency, key, principal, request id, trace id and client. Metadata only. Kept for `retention_days` days (14 by default; the deployment can set 1 to 90). Requests appear within about a second. Responses with status 429 are logged once per key (or principal), route and minute; the rest are only counted. An account logs at most a set number of requests per UTC day (100,000 by default); requests past it are counted, not logged. Requires `tenant_admin`, and a key without Space or metadata restrictions. Needs `knowledge:manage`.
        
        `GET /v2/request-logs`
        """
        return self._send(OPERATIONS["RequestLogs_list"], path_params={}, query={"cursor": cursor, "limit": limit, "status_class": status_class, "route": route, "key_id": key_id, "error_code": error_code, "client": client, "auth": auth, "since": since, "until": until, "request_id": request_id, "trace_id": trace_id}, headers={}, options=options)

    def request_logs_trace(self, *, trace_id: types.Id, options: RequestOptions | None = None) -> types.RetrievalTrace:
        """What a search, context or answer call recorded, by its `trace_id` or `pack_id`: what it returned, candidate counts, stage times and the routing decision. A search trace includes its query. Candidate counts cover only what the caller of that search could read. A `tenant_admin` with `knowledge:manage` reads every trace of the account and sees how long each stage took; anyone else reads only the traces of their own principal, without stage times, and another principal's trace is 404 `not_found`. A key with Space or metadata restrictions cannot read traces. Needs `knowledge:read`.
        
        `GET /v2/retrieval/traces/{trace_id}`
        """
        return self._send(OPERATIONS["RequestLogs_trace"], path_params={"trace_id": trace_id}, query={}, headers={}, options=options)

    def retrieval_answer(self, *, body: types.AnswerRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Answer:
        """Answer a question from the evidence `context` would pick, citing it as `[cN]`. Needs `knowledge:read` and `knowledge:answer`. The model is told when each passage was written and, when known, the date its content is from (`occurred_at`, else `stated_date`); for a question about the present state ("now", "currently", or the same in Chinese), passages on the same topic are ordered newest first. With `stream: true`, the 200 response is `text/event-stream`: `x-mirabase-sse-events` on this operation names the model of each event's `data`, and `stream` on the request describes the order. A generated client keeps the JSON type for the call without `stream`. Up to `answer_concurrency` answers (at `GET /v2/limits`, 3 by default) run at a time per principal, across all of its keys; another waits up to 10 seconds, then returns 429 `rate_limited` with `limit: "concurrency"`. 502 `model_failed` and 503 `answer_unavailable` are worth retrying later. 503 `answer_not_configured` means this deployment has no answer model, so a retry does not help: build the context and run your own model.
        
        `POST /v2/retrieval/answer`
        """
        return self._send(OPERATIONS["Retrieval_answer"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def retrieval_build_context(self, *, body: types.ContextRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.ContextResponse:
        """The service picks and budgets sources for a task. The result explains its choices in `route`. Shares the per-principal concurrency limit described on `search`. When the task asks for a sum, a count, an average, or the largest or smallest value over a table you can read, the service computes it over the whole table by fixed rules, without a model, for up to 3 tables. The result is an item of its own, placed first in its source and citing the table's Entry and version, and `route.rules_fired` includes `table_aggregate:computed`. The service computes only when it understands every word of the task and the table suits the calculation; otherwise it records `table_aggregate:not_computed:<reason>` and still returns the rows as evidence. Rows, cells, and time per request are capped, and past a cap nothing is computed. `answer` uses the same item. Needs `knowledge:read`.
        
        `POST /v2/retrieval/context`
        """
        return self._send(OPERATIONS["Retrieval_buildContext"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def retrieval_context_feedback(self, *, pack_id: types.Id, body: types.ContextFeedbackRequest, options: RequestOptions | None = None) -> None:
        """Report which items of a pack were used. A citation that is not in the pack returns 422 `unknown_citation`. Needs `knowledge:read`.
        
        `POST /v2/retrieval/context/{pack_id}/feedback`
        """
        return self._send(OPERATIONS["Retrieval_contextFeedback"], path_params={"pack_id": pack_id}, query={}, headers={}, body=body, options=options)

    def retrieval_search(self, *, body: types.SearchRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.SearchResponse:
        """Search for `query` in the sources you choose. A write is searchable lexically on the next request. Besides the request rate, each principal has a limit on how many searches and context calls run at once (`retrieval_concurrency`, or `agent_retrieval_concurrency` for an Agent, at `GET /v2/limits`). A call over the limit waits on the server for a free slot, up to five seconds by default, and returns 429 `rate_limited` with `limit: "concurrency"` only when none frees up in that time; then retry after `Retry-After`. The account-wide total (`tenant_retrieval_concurrency`) does not queue: a call over it returns 429 at once. Needs `knowledge:read`.
        
        `POST /v2/retrieval/search`
        """
        return self._send(OPERATIONS["Retrieval_search"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def snapshots_create(self, *, space_id: types.SpaceRef, body: types.CreateSnapshotRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Snapshot:
        """Take a snapshot of the whole Space. Needs `knowledge:write` and editor; an Agent's `write_mode` does not apply,
        since nothing changes. Counts one write and no bytes. A Space holds at most 100 snapshots (409
        `too_many_snapshots`) and a snapshot at most 10,000 files (409 `snapshot_too_large`, nothing is kept); a name in
        use returns 409 `snapshot_name_taken`. A busy Space returns 409 `space_busy`.
        
        `POST /v2/spaces/{space_id}/snapshots`
        """
        return self._send(OPERATIONS["Snapshots_create"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def snapshots_delete(self, *, snapshot_id: types.Id, options: RequestOptions | None = None) -> None:
        """Delete a snapshot. Only its creator or the Space owner can, with `knowledge:write`. The versions it pinned stay. A second delete returns 404 `snapshot_not_found`.
        
        `DELETE /v2/snapshots/{snapshot_id}`
        """
        return self._send(OPERATIONS["Snapshots_delete"], path_params={"snapshot_id": snapshot_id}, query={}, headers={}, options=options)

    def snapshots_list(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Snapshot]:
        """List the snapshots of a Space, newest first. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/snapshots`
        """
        return self._send(OPERATIONS["Snapshots_list"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def snapshots_read(self, *, snapshot_id: types.Id, options: RequestOptions | None = None) -> types.Snapshot:
        """Read one snapshot's record. To read the files it holds, pass `snapshot=<id>` to `tree`, `files`, and `files/content-url`. Needs `knowledge:read`.
        
        `GET /v2/snapshots/{snapshot_id}`
        """
        return self._send(OPERATIONS["Snapshots_read"], path_params={"snapshot_id": snapshot_id}, query={}, headers={}, options=options)

    def spaces_create(self, *, body: types.CreateSpaceRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Space:
        """Create a Space. An account holds at most `tenant_spaces` Spaces (`GET /v2/limits`); exceeding the limit returns 409 `tenant_limit_reached`, and deleting a Space frees its slot. Use one Space per end user or per project to keep their data apart. Needs `knowledge:manage`.
        
        `POST /v2/spaces`
        """
        return self._send(OPERATIONS["Spaces_create"], path_params={}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def spaces_delete(self, *, space_id: types.SpaceRef, confirm_name: str | None = None, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.SpaceDeletion:
        """Delete a Space and everything in it: files with all their versions, ingested Entries, memories, branches,
        snapshots, webhooks, and memberships. It cannot be undone. Only the Space owner can, with `knowledge:manage`, or a
        management key made without `agent_use`; the management key must repeat the Space's name in `confirm_name`.
        
        The Space is removed immediately: it disappears from every read, stops counting toward `tenant_spaces`, and its
        storage is deducted from the account's total. The content itself is erased in the background, each Entry in the
        same way as `POST /v2/entries/{id}/purge`; `entries` reports how many Entries were in the Space.
        
        Deleting the default Space returns 409 `default_space_protected`. While a job (a tree job, an export, an import,
        or a merge) is queued or running in the Space, the request returns 409 `job_in_flight` with its `job_id`; wait for
        the job to finish. With `Idempotency-Key`, repeating the request returns the first response; without it, a second
        delete returns 404 `not_found`.
        
        `DELETE /v2/spaces/{space_id}`
        """
        return self._send(OPERATIONS["Spaces_delete"], path_params={"space_id": space_id}, query={"confirm_name": confirm_name}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def spaces_ensure(self, *, space_id: types.SpaceRef, body: types.EnsureSpaceRequest | None = None, options: RequestOptions | None = None) -> types.Space:
        """Return the Space that carries your own id for it, creating it when there is none. The path must be
        `ext:<external_id>`, such as `PUT /v2/spaces/ext:user-42`; any other value returns 422. One call before the first
        write for a new end user is enough: there is no need to create, catch 409, and look up.
        
        When a Space you can see has that `external_id`, returns 200 with the Space and ignores the request body; this
        requires `knowledge:read`. When none has it, creates the Space and returns 201; this requires `knowledge:manage`
        and counts toward `tenant_spaces`, like `POST /v2/spaces`. Two concurrent calls create one Space and both receive
        it. If a Space you cannot see holds the id, returns 409 `space_external_id_taken`. The body is optional. Sending
        the request again is safe.
        
        `PUT /v2/spaces/{space_id}`
        """
        return self._send(OPERATIONS["Spaces_ensure"], path_params={"space_id": space_id}, query={}, headers={}, body=body, options=options)

    def spaces_list(self, *, cursor: types.Cursor | None = None, limit: int | None = None, external_id: str | None = None, options: RequestOptions | None = None) -> types.Page[types.Space]:
        """Spaces the caller can see, ordered by id, descending. Needs `knowledge:read`. Each Space includes the caller's own `write_root` and `read_root` when they are set. With `external_id` the page holds the one Space with that id, or nothing when there is none or the caller cannot see it.
        
        `GET /v2/spaces`
        """
        return self._send(OPERATIONS["Spaces_list"], path_params={}, query={"cursor": cursor, "limit": limit, "external_id": external_id}, headers={}, options=options)

    def spaces_list_members(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.SpaceMember]:
        """Members of a Space with their role, `write_mode`, `write_root`, and `read_root`, ordered by principal id. Needs `knowledge:read` and a Space the caller can see. A caller limited to a `read_root` does not see other members' roots that lie outside it.
        
        `GET /v2/spaces/{space_id}/members`
        """
        return self._send(OPERATIONS["Spaces_listMembers"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def spaces_processing(self, *, space_id: types.SpaceRef, options: RequestOptions | None = None) -> types.SpaceProcessing:
        """Processing progress of a Space: how many Entries are queued, being processed, searchable, ready and failed, the
        rate at which they become searchable, and an estimate of when the rest will be. Poll this during a bulk import
        instead of reading every Entry. Counts only Entries the caller can see. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/processing`
        """
        return self._send(OPERATIONS["Spaces_processing"], path_params={"space_id": space_id}, query={}, headers={}, options=options)

    def spaces_read(self, *, space_id: types.SpaceRef, options: RequestOptions | None = None) -> types.Space:
        """Read one Space. Returns 404 `not_found` if the Space does not exist or the caller cannot see it. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}`
        """
        return self._send(OPERATIONS["Spaces_read"], path_params={"space_id": space_id}, query={}, headers={}, options=options)

    def spaces_remove_member(self, *, space_id: types.SpaceRef, principal_id: types.Id, options: RequestOptions | None = None) -> None:
        """Remove a member. Only the Space owner can remove a member. Removing a principal who is not a member returns 404 `not_found`. The owner's own membership cannot be removed: that returns 409 `owner_membership_immutable`. Needs `knowledge:manage`.
        
        `DELETE /v2/spaces/{space_id}/members/{principal_id}`
        """
        return self._send(OPERATIONS["Spaces_removeMember"], path_params={"space_id": space_id, "principal_id": principal_id}, query={}, headers={}, options=options)

    def spaces_set_member(self, *, space_id: types.SpaceRef, principal_id: types.Id, body: types.SetSpaceMemberRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.SpaceMember:
        """Grant a Space role, write mode, write root, and read root. Only the Space owner can set members; changing the owner's own membership returns 409 `owner_membership_immutable`. Needs `knowledge:manage`.
        
        `PUT /v2/spaces/{space_id}/members/{principal_id}`
        """
        return self._send(OPERATIONS["Spaces_setMember"], path_params={"space_id": space_id, "principal_id": principal_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def spaces_transfer(self, *, space_id: types.SpaceRef, body: types.TransferSpaceRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.SpaceTransfer:
        """Give a Space to another person of the account. The new owner gets the owner's rights at once and the previous
        owner leaves the Space: add them again with `PUT /v2/spaces/{space_id}/members/{principal_id}` if they still need
        it. Content does not change.
        
        The Space owner can transfer it, and so can the account Owner in person or a management key for a shared Space.
        A default Space returns 409 `default_space_protected`, except that of a removed Agent: the account Owner in person
        can transfer it, and a management key when the Owner created the Agent. A person who has no Space of their own yet returns 409
        `personal_space_required`, because this one would become their default Space. Transferring to the current owner changes nothing. Needs
        `knowledge:manage`, except with a management key.
        
        `POST /v2/spaces/{space_id}/transfer`
        """
        return self._send(OPERATIONS["Spaces_transfer"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def spaces_update(self, *, space_id: types.SpaceRef, body: types.UpdateSpaceRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Space:
        """Change a Space's name, description, `external_id`, extraction settings (`extraction`: standing instructions for memory extraction and the Space's own fact types; owner only, 403 `forbidden` otherwise), or `require_if_match_for_agents` (owner only); send at least one, and pass `null` to clear `description`, `external_id` or `extraction`. An `external_id` already in use returns 409 `space_external_id_taken`. Needs `knowledge:manage` and, except with a management key, the owner or editor role; a member with a `write_root` or `read_root` cannot change any of these (403 `outside_write_root`). The change is written to the audit log.
        
        `PATCH /v2/spaces/{space_id}`
        """
        return self._send(OPERATIONS["Spaces_update"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def tasks_record_task(self, *, space_id: types.SpaceRef, body: types.TaskTraceRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.TaskRecord:
        """Record how a task was done, from a structured trace. The steps are derived without a model and the same trace
        always gives the same steps: failed calls, edits that a later `git checkout --`, `git restore` or `rm` reverted, and
        earlier runs of a command that ran again later are removed as dead ends, and reads after the verify run are dropped.
        Each step has preconditions (files that must exist, files written before it) and postconditions (files written, the
        exit code). The record is written as `/.mirabase/tasks/<yyyy-mm>/<task_id>.md`, an ordinary versioned file: read,
        list, diff, trash and purge it with the file endpoints. A member with a `write_root` (or only a `read_root`) in the
        Space gets the record inside that directory, at `<root>/.mirabase/tasks/<yyyy-mm>/<task_id>.md`; `path` in the
        response is where it is. Who can read a record follows from its path, as for any file. Files below a
        `.mirabase/tasks/` directory are not used as knowledge by `POST /v2/retrieval/context` and are not distilled into
        memories; search still finds them. Touched files are matched to the Space file under `project_root` and recorded
        with their version when you can read them. Only the fields of the request are accepted (anything else is 422);
        never send file contents or tool output. Secrets in the prompt, commands and paths are redacted before anything is
        stored. The write follows the rules of `PUT /v2/spaces/{space_id}/files` at that path, including `write_root`
        (403 `outside_write_root`), quotas and 409 `space_busy`; a key with a `metadata_scope` gets 403
        `scoped_key_route_unavailable`. A record is at most 262,144 bytes (413 `payload_too_large`: send fewer or shorter
        tool calls). A key writes at most 200 records an hour; beyond that, 429 `rate_limited` with `limit: task_records`
        and `Retry-After`. With `Idempotency-Key`, a retry returns the same record. Needs `knowledge:write`. Only on
        deployments with task records enabled; elsewhere 404.
        
        `POST /v2/spaces/{space_id}/tasks`
        """
        return self._send(OPERATIONS["Tasks_recordTask"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def transfers_archive_url(self, *, job_id: types.Id, expires_in: int | None = None, options: RequestOptions | None = None) -> types.ArchiveUrl:
        """A signed URL for an export's archive. Only whoever started the export and the Space owner can get it. An export
        still running returns 409 `artifact_not_ready`; one that failed, expired after 7 days, or was invalidated by a
        purge returns 410 `artifact_expired`. Any other job returns 404. Needs `knowledge:read`.
        
        `GET /v2/jobs/{job_id}/content-url`
        """
        return self._send(OPERATIONS["Transfers_archiveUrl"], path_params={"job_id": job_id}, query={"expires_in": expires_in}, headers={}, options=options)

    def transfers_create_export(self, *, space_id: types.SpaceRef, idempotency_key: types.IdempotencyKey | None = None, body: types.CreateExportRequest | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Export the Space's files as a tar archive, always as a job: returns 202 with `job_id` and `Location`. Needs
        `knowledge:read` and a Space you can see; a member with a `read_root` exports only what is under it, and a `path`
        outside it returns 404. The file list is fixed when the job starts, so the archive is consistent at that moment;
        with `snapshot`, at the snapshot's. The archive holds `manifest.json` (`format: "mirabase-export/1"`, each file's
        `path`, `entry_id`, `version_id`, `size_bytes`, `media_type`, `sha256`), then each file at `files/<path>`. Only
        files are exported: content without a path, memories, and version history are not. An export over 10,000 files or
        the deployment's byte limit returns 409 `export_too_large` (export one `path` at a time). A Space runs at most 4
        exports at a time, counted apart from jobs that change the tree (429 `too_many_jobs`). Download with
        `GET /v2/jobs/{job_id}/content-url` for 7 days; purging any file in the Space makes its exports unavailable (410
        `artifact_expired`, or the running job fails with `export_invalidated`), and so does setting or changing the
        `read_root` of the member who started the export. The body can be left out: that exports the whole Space, the same
        as `{}`.
        
        `POST /v2/spaces/{space_id}/exports`
        """
        return self._send(OPERATIONS["Transfers_createExport"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def transfers_create_fork(self, *, space_id: types.SpaceRef, body: types.CreateForkRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Not live yet (x-mirabase-stage: planned): calls fail, and the operation may change before it ships.
        
        Planned: copy this Space into a new Space you own. Until then, take a snapshot, export it with `snapshot`, create
        a Space, and import the archive there.
        
        `POST /v2/spaces/{space_id}/forks`
        """
        return self._send(OPERATIONS["Transfers_createFork"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def transfers_create_import(self, *, space_id: types.SpaceRef, body: types.CreateImportRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.JobReceipt:
        """Import a tar or gzip-compressed tar archive into this Space, always as a job: returns 202 with `job_id` and
        `Location`. Needs `knowledge:write`, `knowledge:read`, editor, and a target directory inside your `write_root`. An
        archive exported by this API imports its `files/` members under `path` with their recorded media types from
        `manifest.json`, so export and import round-trip; any other archive imports every member under `path`, with the
        media type inferred from the file name. Each file is written like `PUT .../files`: the same path rules, write
        roots, `write_mode`, quotas, and change events, and the same bytes make no new version. A member that cannot be
        written (bad or reserved path, a link or special file, over 16 MiB, a conflict, an Agent in `proposal` mode
        changing a file it does not own) counts in `result.failed` and the job goes on; `result.failures` gives the first
        100 by member index and error code, never by path. The job is not atomic: it commits 200 members at a time, and a
        quota running out stops it with what was already imported kept. A non-tar archive returns 422
        `unsupported_archive`; an archive over the deployment's size limit or over 10,000 members returns 413
        `archive_too_large`.
        
        `POST /v2/spaces/{space_id}/imports`
        """
        return self._send(OPERATIONS["Transfers_createImport"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def trash_purge(self, *, space_id: types.SpaceRef, body: types.PurgeTrashRequest | None = None, options: RequestOptions | None = None) -> types.PurgeTrashReceipt:
        """Erase what is in this Space's trash: the same as `POST /v2/entries/{id}/purge` for each trashed Entry you can see, so it needs `knowledge:manage` and the Space owner role, cannot be undone, covers the Space's branches too, and frees storage quota immediately. At most 100 Entries a call; `has_more` says to call again, and calling again is always safe. `delete_batch_id` erases only what one delete removed. List the trash first with `GET /v2/entries?trashed=true`.
        
        `POST /v2/spaces/{space_id}/trash/purge`
        """
        return self._send(OPERATIONS["Trash_purge"], path_params={"space_id": space_id}, query={}, headers={}, body=body, options=options)

    def tree_list(self, *, space_id: types.SpaceRef, path: types.Path | None = None, recursive: bool | None = None, branch: types.BranchRef | None = None, snapshot: types.SnapshotRef | None = None, as_of: str | datetime | None = None, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.TreePage:
        """List a directory, or return one file. A member with a `read_root` only sees that directory and what is under it:
        any other path, including `/` and the directories above the root, returns 404 `not_found`.
        `GET /v2/spaces/{space_id}` shows your `read_root`.
        
        With `snapshot` the listing is the snapshot's: directories are the ones its files were in, `changes_cursor` is the
        snapshot's, and a page cursor from one kind of listing does not work in the other.
        
        With `as_of` the listing is the tree as it was at that moment, rebuilt from the Space's change history (kept for
        90 days; an earlier moment returns 422 `as_of_out_of_range`): files with the version they had then, and the
        directories they were in (an empty directory leaves no trace). Files that are in the trash or purged now are not
        listed. `as_of.complete` is false when a file that existed then cannot be placed (`unresolved_entries`).
        `changes_cursor` is the change feed's position at that moment. A Space with too much recent history returns 422
        `as_of_history_too_large`. Needs `knowledge:read`.
        
        `GET /v2/spaces/{space_id}/tree`
        """
        return self._send(OPERATIONS["Tree_list"], path_params={"space_id": space_id}, query={"path": path, "recursive": recursive, "branch": branch, "snapshot": snapshot, "as_of": as_of, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def tree_operations(self, *, space_id: types.SpaceRef, body: types.TreeOperationsRequest, branch: types.BranchRef | None = None, idempotency_key: types.IdempotencyKey | None = None, prefer: str | None = None, options: RequestOptions | None = None) -> types.TreeOperationsResponse | types.JobReceipt:
        """Create directories and move, copy, delete, and restore paths in one request: 1 to 200 operations, applied in
        order, all of them or none. One request deletes, restores, or copies at most 200 nodes and moves at most 1000;
        larger subtrees return 409 `subtree_too_large`. With `Prefer: respond-async`, a request of one `move`, `copy`,
        recursive `delete`, or `restore` by `delete_batch_id` over the limit runs as a job instead, up to 10,000 nodes,
        and returns 202 with `job_id`, `Location`, and `Preference-Applied: respond-async`. Everything that can be checked
        up front is checked before the job exists; each chunk checks permissions again, so revoking a key or a membership
        stops the job. A job `move` is one transaction; `delete`, `restore`, and `copy` run in chunks of 200 nodes and are
        not atomic. A Space runs at most 4 jobs that change the tree at a time, and 4 exports on top of those; the next
        returns 429 `too_many_jobs`. `copy` returns the new Entries in `copies`. A member with a `write_root` can only
        change nodes under it (403 `outside_write_root`); deleting a directory that is, or contains, any member's
        `write_root` returns 409 `directory_is_write_root`, for the Space owner too. A member with a `read_root` gets 404
        for a `from` or `path` outside it and 403 `outside_write_root` for a target outside its write root, whether or not
        something is there; deleting a directory that is, or contains, a member's `read_root` returns 409
        `directory_is_read_root`. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/tree/operations`
        """
        return self._send(OPERATIONS["Tree_operations"], path_params={"space_id": space_id}, query={"branch": branch}, headers={"Idempotency-Key": idempotency_key, "Prefer": prefer}, body=body, options=options)

    def uploads_abort(self, *, upload_id: types.Id, options: RequestOptions | None = None) -> None:
        """Discard the uploaded parts. Aborting an aborted upload again returns 204; aborting a completed upload returns 409 `upload_not_open`. Needs `knowledge:write`.
        
        `POST /v2/uploads/{upload_id}/abort`
        """
        return self._send(OPERATIONS["Uploads_abort"], path_params={"upload_id": upload_id}, query={}, headers={}, options=options)

    def uploads_complete(self, *, upload_id: types.Id, body: types.CompleteUploadRequest, if_match: str | None = None, prefer: str | None = None, if_none_match: str | None = None, options: RequestOptions | None = None) -> types.FileWrite | types.BranchFileWrite | types.ProposalReceipt:
        """Join the parts and write the file at its path, the same as `PUT /v2/spaces/{space_id}/files`. Identical content returns `version_created: false`. Completing again returns the same version or the same proposal. An aborted upload returns 409 `upload_not_open`, and one past its `expires_at` returns 422 `upload_expired`: start a new upload. A stored object whose size or media type differs from what the upload declared returns 422 `upload_size_mismatch` or 415 `upload_media_type_mismatch`, and bytes that do not hash to `checksum_sha256` return 422 `validation_error`. Needs `knowledge:write`.
        
        `POST /v2/uploads/{upload_id}/complete`
        """
        return self._send(OPERATIONS["Uploads_complete"], path_params={"upload_id": upload_id}, query={}, headers={"If-Match": if_match, "Prefer": prefer, "If-None-Match": if_none_match}, body=body, options=options)

    def uploads_create(self, *, space_id: types.SpaceRef, body: types.CreateUploadRequest, branch: types.BranchRef | None = None, mode: Literal["644", "755"] | None = None, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Upload:
        """Start a multipart upload. Get part URLs from `POST /v2/uploads/{upload_id}/parts`, `PUT` each part, then call `POST /v2/uploads/{upload_id}/complete`. The same `Idempotency-Key` returns the same upload. With `branch`, completing the upload writes to that branch. Needs `knowledge:write`.
        
        `POST /v2/spaces/{space_id}/uploads`
        """
        return self._send(OPERATIONS["Uploads_create"], path_params={"space_id": space_id}, query={"branch": branch, "mode": mode}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def uploads_parts(self, *, upload_id: types.Id, body: types.UploadPartsRequest, options: RequestOptions | None = None) -> types.UploadParts:
        """Get signed URLs for up to 128 parts of an upload, good for five minutes. `PUT` each part to its URL with the returned `required_headers` and keep the `ETag`. Parts already received are left out, so calling it again resumes. An upload that is completed or aborted returns 409 `upload_not_open`, and one past its `expires_at` returns 422 `upload_expired`: start a new upload. Needs `knowledge:write`.
        
        `POST /v2/uploads/{upload_id}/parts`
        """
        return self._send(OPERATIONS["Uploads_parts"], path_params={"upload_id": upload_id}, query={}, headers={}, body=body, options=options)

    def usage_limits(self, *, options: RequestOptions | None = None) -> types.Limits:
        """The limits that apply to this account: this deployment's figures, lowered to the plan's where the plan sets one (`plan`). `tenant_requests_per_minute_*` and `tenant_retrieval_concurrency` are the account-wide totals on top of each key's own figures. Over a stored quota the API returns 429 `quota_exceeded` with `quota` naming it. Needs no capability: any valid key can read them.
        
        `GET /v2/limits`
        """
        return self._send(OPERATIONS["Usage_limits"], path_params={}, query={}, headers={}, options=options)

    def usage_queue(self, *, options: RequestOptions | None = None) -> types.AccountQueue:
        """Your account's processing queue: how many jobs wait and run, whether processing is paused, the oldest wait, an estimate of how long the due jobs need, and the limit on queued jobs that make content searchable, past which writes get 429 `ingest_backlog`. Requires `tenant_admin` and a key without Space or metadata restrictions (403 `forbidden` otherwise). Needs `knowledge:read`.
        
        `GET /v2/queue`
        """
        return self._send(OPERATIONS["Usage_queue"], path_params={}, query={}, headers={}, options=options)

    def usage_usage(self, *, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.UsagePage:
        """Metered usage per visible Space, ordered by Space id, then metric. A `tenant_admin` key without Space restrictions also gets `tenant_totals` on the first page. Needs `knowledge:read`.
        
        `GET /v2/usage`
        """
        return self._send(OPERATIONS["Usage_usage"], path_params={}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def usage_usage_history(self, *, group_by: types.UsageHistoryGroup | None = None, days: int | None = None, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.UsageHistoryPage:
        """Usage of the last 30 days, grouped by day, by API key or by operation: requests and the service's model usage
        (calls, tokens, audio seconds, images, pages). Counts only, no prices. A `tenant_admin` key without Space or
        metadata restrictions reads the whole account. Any other key reads only its own usage: its rows, and with
        `group_by=key` a single row. A key limited to a metadata scope gets 403 `scoped_key_route_unavailable`, as on
        `GET /v2/usage`. A cursor belongs to the `group_by` it was issued for (422 `validation_error` otherwise). Figures
        can trail a request by a few seconds. Needs `knowledge:read`.
        
        `GET /v2/usage/history`
        """
        return self._send(OPERATIONS["Usage_usageHistory"], path_params={}, query={"group_by": group_by, "days": days, "cursor": cursor, "limit": limit}, headers={}, options=options)

    def usage_usage_history_export(self, *, group_by: types.UsageHistoryGroup | None = None, days: int | None = None, options: RequestOptions | None = None) -> str:
        """The same figures as `GET /v2/usage/history` as one CSV file (RFC 4180, UTF-8, a header line, every row of the
        window, not paginated). The first column is `day`, `api_key_id` or `operation`; the others carry the names of
        the JSON fields, and `group_by=operation` has no request columns. The same rule decides whose usage a caller
        reads. Needs `knowledge:read`.
        
        `GET /v2/usage/history/export`
        """
        return self._send(OPERATIONS["Usage_usageHistoryExport"], path_params={}, query={"group_by": group_by, "days": days}, headers={}, options=options)

    def usage_control_acknowledge(self, *, alert_id: types.Id, options: RequestOptions | None = None) -> types.Acknowledged:
        """Marks one alert as read. 404 for an alert this account does not have.
        
        `POST /v2/billing/alerts/{alert_id}/acknowledge`
        """
        return self._send(OPERATIONS["UsageControl_acknowledge"], path_params={"alert_id": alert_id}, query={}, headers={}, options=options)

    def usage_control_acknowledge_all(self, *, options: RequestOptions | None = None) -> types.Acknowledged:
        """Marks every alert as read.
        
        `POST /v2/billing/alerts/acknowledge`
        """
        return self._send(OPERATIONS["UsageControl_acknowledgeAll"], path_params={}, query={}, headers={}, options=options)

    def usage_control_alerts(self, *, cursor: types.Cursor | None = None, limit: int | None = None, unacknowledged: bool | None = None, options: RequestOptions | None = None) -> types.BillingAlertPage:
        """The account's billing alerts, newest first, and how many are not acknowledged. `unacknowledged=true` lists only those.
        
        `GET /v2/billing/alerts`
        """
        return self._send(OPERATIONS["UsageControl_alerts"], path_params={}, query={"cursor": cursor, "limit": limit, "unacknowledged": unacknowledged}, headers={}, options=options)

    def usage_control_controls(self, *, options: RequestOptions | None = None) -> types.BillingControls:
        """The monthly budget, alert thresholds, low-balance threshold, email switch and alert webhook, with this month's usage.
        409 `billing_not_applicable` for an account that is not on prepaid tokens.
        
        `GET /v2/billing/controls`
        """
        return self._send(OPERATIONS["UsageControl_controls"], path_params={}, query={}, headers={}, options=options)

    def usage_control_export_usage(self, *, group_by: str | None = None, from_: str | None = None, to: str | None = None, api_key_id: str | None = None, space_id: str | None = None, category: str | None = None, options: RequestOptions | None = None) -> str:
        """The same rows as CSV, at most 50,000 (422 beyond: narrow the range or the grouping).
        
        `GET /v2/billing/usage/export`
        """
        return self._send(OPERATIONS["UsageControl_exportUsage"], path_params={}, query={"group_by": group_by, "from": from_, "to": to, "api_key_id": api_key_id, "space_id": space_id, "category": category}, headers={}, options=options)

    def usage_control_prices(self, *, options: RequestOptions | None = None) -> types.PublicPriceSheet:
        """Every price the service charges by, in tokens, and the categories of the usage breakdown. Needs no credentials;
        cacheable for five minutes. Estimate a request before sending it, or reconcile the ledger after.
        
        `GET /v2/billing/prices`
        """
        return self._send(OPERATIONS["UsageControl_prices"], path_params={}, query={}, headers={}, options=options)

    def usage_control_usage(self, *, group_by: str | None = None, from_: str | None = None, to: str | None = None, api_key_id: str | None = None, space_id: str | None = None, category: str | None = None, limit: int | None = None, cursor: str | None = None, options: RequestOptions | None = None) -> types.TokenUsagePage:
        """Tokens charged by day, API key, Space, category and operation (any combination, `group_by`), with filters, for up
        to 366 days. Rows are sorted by the grouping fields; `limit` is 1 to 1000 (default 100). The figures are the
        ledger's: they add up exactly to its usage entries.
        
        `GET /v2/billing/usage`
        """
        return self._send(OPERATIONS["UsageControl_usage"], path_params={}, query={"group_by": group_by, "from": from_, "to": to, "api_key_id": api_key_id, "space_id": space_id, "category": category, "limit": limit, "cursor": cursor}, headers={}, options=options)

    def versions_batch_status(self, *, body: types.BatchStatusRequest, options: RequestOptions | None = None) -> types.BatchStatusResponse:
        """Return the processing status of up to 100 versions in one call, one result per id in the order sent. A version you cannot see is reported as `not_found`, the same as one that does not exist. Counted as a read and never charged. Needs `knowledge:read`.
        
        `POST /v2/versions/batch-status`
        """
        return self._send(OPERATIONS["Versions_batchStatus"], path_params={}, query={}, headers={}, body=body, options=options)

    def versions_status(self, *, version_id: types.Id, options: RequestOptions | None = None) -> types.WriteStatus:
        """Return the processing status of one version: whether search finds it (`searchable`), whether every later step has ended (`processed`), and how. A version you cannot see returns 404 `not_found`, the same as one that does not exist. Poll it with backoff until `terminal` is true, or send `Prefer: wait` on the write. Reading it is never charged. Needs `knowledge:read`.
        
        `GET /v2/versions/{version_id}/status`
        """
        return self._send(OPERATIONS["Versions_status"], path_params={"version_id": version_id}, query={}, headers={}, options=options)

    def webhooks_create(self, *, space_id: types.SpaceRef, body: types.CreateWebhookRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.CreatedWebhook:
        """Subscribe to this Space's changes. Needs `knowledge:manage`, `knowledge:read` (deliveries carry content and run as
        this credential), and ownership of the Space. A Space holds at most 10 webhooks (returns 409 `too_many_webhooks`).
        An invalid URL returns 422 `invalid_webhook_url`. Returns 503 `webhooks_unavailable` when this deployment has no
        webhook encryption key. The signing secret is returned in this response only; if you lose it, call
        `rotate-secret`.
        
        `POST /v2/spaces/{space_id}/webhooks`
        """
        return self._send(OPERATIONS["Webhooks_create"], path_params={"space_id": space_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)

    def webhooks_delete(self, *, webhook_id: types.Id, options: RequestOptions | None = None) -> None:
        """Delete a webhook. Stops deliveries and drops the delivery log. Works without an encryption key. A second delete returns 404 `webhook_not_found`. Needs `knowledge:manage` and ownership of the webhook's Space.
        
        `DELETE /v2/webhooks/{webhook_id}`
        """
        return self._send(OPERATIONS["Webhooks_delete"], path_params={"webhook_id": webhook_id}, query={}, headers={}, options=options)

    def webhooks_deliveries(self, *, webhook_id: types.Id, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.WebhookDelivery]:
        """Returns delivery attempts from the last 30 days, newest first. Needs `knowledge:manage` and ownership of the webhook's Space.
        
        `GET /v2/webhooks/{webhook_id}/deliveries`
        """
        return self._send(OPERATIONS["Webhooks_deliveries"], path_params={"webhook_id": webhook_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def webhooks_list(self, *, space_id: types.SpaceRef, cursor: types.Cursor | None = None, limit: int | None = None, options: RequestOptions | None = None) -> types.Page[types.Webhook]:
        """List this Space's webhooks, newest first. Needs `knowledge:manage` and ownership of the Space.
        
        `GET /v2/spaces/{space_id}/webhooks`
        """
        return self._send(OPERATIONS["Webhooks_list"], path_params={"space_id": space_id}, query={"cursor": cursor, "limit": limit}, headers={}, options=options)

    def webhooks_read(self, *, webhook_id: types.Id, options: RequestOptions | None = None) -> types.Webhook:
        """Read one webhook, without its signing secret. Needs `knowledge:manage` and ownership of the webhook's Space.
        
        `GET /v2/webhooks/{webhook_id}`
        """
        return self._send(OPERATIONS["Webhooks_read"], path_params={"webhook_id": webhook_id}, query={}, headers={}, options=options)

    def webhooks_rotate_secret(self, *, webhook_id: types.Id, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.RotatedWebhookSecret:
        """Replace a webhook's signing secret. The response carries the new secret, effective at once with no overlap. Needs `knowledge:manage` and ownership of the webhook's Space.
        
        `POST /v2/webhooks/{webhook_id}/rotate-secret`
        """
        return self._send(OPERATIONS["Webhooks_rotateSecret"], path_params={"webhook_id": webhook_id}, query={}, headers={"Idempotency-Key": idempotency_key}, options=options)

    def webhooks_update(self, *, webhook_id: types.Id, body: types.UpdateWebhookRequest, idempotency_key: types.IdempotencyKey | None = None, options: RequestOptions | None = None) -> types.Webhook:
        """Change a webhook's URL, event kinds, description, or status, or skip what it has not delivered yet with
        `reset_cursor`. Send at least one field. Needs `knowledge:manage` and ownership of the webhook's Space; `url`,
        `ops`, `reset_cursor` and `status: active` also need `knowledge:read`. Returns 503 `webhooks_unavailable` without
        an encryption key.
        
        `PATCH /v2/webhooks/{webhook_id}`
        """
        return self._send(OPERATIONS["Webhooks_update"], path_params={"webhook_id": webhook_id}, query={}, headers={"Idempotency-Key": idempotency_key}, body=body, options=options)
