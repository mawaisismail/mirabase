// Synthetic Timneh data, shaped like the SDK's getEntry(id) result: { entry, versions }
// (packages/sdk-js/index.d.ts in knotport-ai/timneh). Nothing here belongs to a real person or node.
// The entry IDs are UUIDs because TimnehNode.getEntry checks for a full UUID.

export const selectedNote = {
  entry: {
    id: "5f0c2a7e-2f4b-4a9d-9c1e-7b3a8d6e0f21",
    version: 4,
    status: "active",
    node: "owner@notes.example",
    profiles: ["Release notes", "Personal"],
    type: "note",
    category: "context",
    text: "Quokka ships on Monday. The press briefing follows on Tuesday.",
    data: {
      title: "Quokka launch",
      private_marker: "PRIVATE-QUOKKA-7F3",
      ship_date: "2026-12-21",
      audience: ["release-team"],
    },
    created_at: "2026-11-20T08:10:00Z",
    updated_at: "2026-12-18T16:20:00Z",
  },
  versions: [
    {
      version: 3,
      status: "superseded",
      text: "Quokka ships on Friday. The press briefing follows on Tuesday.",
      data: { ship_date: "2026-12-18" },
      updated_at: "2026-12-15T12:00:00Z",
    },
  ],
};

export const controlNote = {
  entry: {
    id: "b8e1d4c0-6a2f-4c3b-8e5d-9f7a1c2b4d68",
    version: 2,
    status: "active",
    node: "owner@notes.example",
    profiles: ["Personal"],
    type: "note",
    category: "context",
    text: "Quokka ships on Sunday. This control note is never shared.",
    data: {
      title: "Private travel",
      private_marker: "CONTROL-QUOKKA-9Z1",
      ship_date: "2026-12-20",
    },
    created_at: "2026-11-22T07:30:00Z",
    updated_at: "2026-12-14T09:05:00Z",
  },
  versions: [],
};
