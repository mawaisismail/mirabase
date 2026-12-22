/**
 * A LangGraph.js graph with long-term memory in Mirabase: each user's memories are JSON files in their own Space.
 *
 *   export MIRABASE_API_KEY=...          # and MIRABASE_API_URL for a local stack
 *   node --experimental-strip-types examples/memory-graph.ts ada "I am vegetarian"
 *   node --experimental-strip-types examples/memory-graph.ts ada "what should I cook tonight?"
 *
 * No model is called: the graph stores what the user says and shows what it recalls for the next message. Put your
 * model call in the node and the recalled memories in its prompt.
 */
import { randomUUID } from "node:crypto";

import { Annotation, START, StateGraph } from "@langchain/langgraph";
import { Mirabase } from "@mirabase/sdk/developer";

import { MirabaseStore } from "@mirabase/langgraph";

const [user, message] = process.argv.slice(2);
if (user === undefined || message === undefined) {
  console.error("usage: memory-graph.ts <user> <message>");
  process.exit(1);
}

const State = Annotation.Root({ user: Annotation<string>, message: Annotation<string>, recalled: Annotation<string[]> });

// One Space per end user: nothing one user stores is visible to another.
const store = new MirabaseStore({ client: await new Mirabase().spaceFor(`langgraph-demo-${user}`) });
const graph = new StateGraph(State)
  .addNode("respond", async (state, runtime) => {
    const namespace = [state.user, "memories"];
    const found = (await runtime.store?.search(namespace, { query: state.message, limit: 5 })) ?? [];
    await runtime.store?.put(namespace, randomUUID(), { text: state.message });
    return { recalled: found.map((item) => String(item.value["text"])) };
  })
  .addEdge(START, "respond")
  .compile({ store });

const result = await graph.invoke({ user, message, recalled: [] });
console.log("Recalled before this message:", result.recalled.length > 0 ? result.recalled : "nothing yet");
