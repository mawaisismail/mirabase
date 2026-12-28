import { Mirabase } from "@mirabase/sdk/developer";

// The starter's owner creates the Space and one identity per agent. Each agent gets its own key:
// with a shared key, `excludeActor: "me"` would hide the writer's changes from the reviewer too.
const baseUrl = process.env.MIRABASE_API_URL;
if (!baseUrl || !process.env.MIRABASE_API_KEY) {
  throw new Error("Load MIRABASE_API_URL and MIRABASE_API_KEY from the local starter first (see README.md).");
}
const owner = new Mirabase({ baseUrl });
const space = await owner.spaces.create({ name: "React to changes" });

async function agentKey(name: string): Promise<string> {
  const agent = await owner.principals.create({
    kind: "agent",
    display_name: name,
    grant_capabilities: ["knowledge:read", "knowledge:write"],
  });
  await owner.spaces.members.set(agent.id, { role: "editor" }, { spaceId: space.id });
  const key = await owner.keys.create({
    actor_id: agent.id,
    name,
    grant_capabilities: ["knowledge:read", "knowledge:write"],
    allowed_space_ids: [space.id],
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    revealable: false,
  });
  if (!key.token) throw new Error(`No token was issued for ${name}.`);
  return key.token;
}

const writerKey = await agentKey("Plan writer");
const reviewerKey = await agentKey("Plan reviewer");
console.log(`Space ${space.id}. Keys expire in one hour. Run these in two terminals:\n`);
console.log(
  `MIRABASE_API_URL=${baseUrl} MIRABASE_SPACE_ID=${space.id} MIRABASE_API_KEY=${reviewerKey} pnpm -C examples/react-to-changes reviewer`,
);
console.log(
  `MIRABASE_API_URL=${baseUrl} MIRABASE_SPACE_ID=${space.id} MIRABASE_API_KEY=${writerKey} pnpm -C examples/react-to-changes writer`,
);
