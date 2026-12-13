import { initLlama, type LlamaContext } from "llama.rn";
import { modelPath, noteLoadFailed, noteLoadOk } from "./model";
import { HOW_TO } from "./facts";

/**
 * The on-device model, loaded once per visit to Ask AI and released when the
 * resident leaves (it holds ~500 MB of RAM). Nothing is persisted: the chat is
 * whatever the screen passes in, and it lives only in that screen's state.
 */
let ctx: LlamaContext | null = null;
let loading: Promise<LlamaContext> | null = null;

export async function loadModel(): Promise<void> {
  if (ctx) return;
  if (!loading) {
    loading = initLlama({
      model: modelPath(),
      n_ctx: 2048, // prompt (~500 tokens of facts) + a few turns + the reply
      n_threads: 4,
      n_gpu_layers: 0, // CPU only: predictable on every phone
      use_mlock: false,
    });
  }
  try {
    ctx = await loading;
    noteLoadOk().catch(() => {});
  } catch (e) {
    // A bad file fails here: fetch one clean copy. If that fails too, the phone
    // can't run it (memory, CPU): stop instead of re-downloading every visit.
    await noteLoadFailed().catch(() => {});
    throw e;
  } finally {
    loading = null;
  }
}

export async function releaseModel(): Promise<void> {
  const c = ctx;
  ctx = null;
  if (c) {
    await settle(() => c.stopCompletion());
    await settle(() => c.release());
  }
}

export async function stopReply(): Promise<void> {
  const c = ctx;
  if (c) await settle(() => c.stopCompletion());
}

// Native calls may throw synchronously or return a non-promise (e.g. on a
// context torn down by a reload); either way, freeing memory must not throw.
async function settle(fn: () => unknown): Promise<void> {
  try {
    await fn();
  } catch {}
}

export type Turn = { role: "user" | "assistant"; content: string };

const systemPrompt = (facts: string) => `You are the GetMyHelp assistant inside a home-help app for residents of a housing society.
Answer in 1 to 3 short sentences, in the same language the resident uses (English, Hindi or Hinglish).
Use ONLY the FACTS and HOW-TO below. Never invent names, dates, amounts or rules.
If the answer is not there, say you don't know and suggest contacting the society office.

FACTS:
${facts}

HOW-TO:
${HOW_TO}`;

/**
 * Stream a reply. `history` is the visible chat (oldest first); only the last
 * few turns are sent so the prompt stays inside the context window.
 */
export async function reply(facts: string, history: Turn[], onToken: (text: string) => void): Promise<string> {
  if (!ctx) throw new Error("Model not loaded");
  let text = "";
  const res = await ctx.completion(
    {
      messages: [{ role: "system", content: systemPrompt(facts) }, ...history.slice(-6)],
      n_predict: 160,
      temperature: 0.2,
      top_p: 0.9,
      stop: ["<|im_end|>", "<|endoftext|>"],
    },
    (data) => {
      text += data.token;
      onToken(text);
    }
  );
  return (res?.text ?? text).trim();
}
