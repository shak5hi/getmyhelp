import * as FileSystem from "expo-file-system/legacy";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import { Platform } from "react-native";
import { useSyncExternalStore } from "react";
import { canRunAi } from "./support";

/**
 * The on-device model for Ask AI: Qwen2.5-0.5B-Instruct, 4-bit (q4_0) GGUF,
 * Apache-2.0, from Hugging Face.
 *
 * It isn't inside the app (on Android llama.cpp needs a real file, so bundling
 * would mean ~860 MB on every phone). Instead it's fetched quietly in the
 * background once a resident reaches Home: Wi-Fi only, resumable across app
 * restarts, so by the time they open Ask AI it is normally already there.
 *
 * Integrity: exact size check. Hashing 430 MB in JS is too slow on a phone, and
 * llama.cpp refuses a corrupt GGUF anyway (llm.ts deletes the file if loading
 * fails, and the next prefetch fetches a clean copy).
 */
export const MODEL = {
  name: "Qwen2.5 0.5B",
  url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_0.gguf",
  bytes: 428_730_208,
  // For reference / manual verification (Hugging Face LFS oid).
  sha256: "7671c0c304e6ce5a7fc577bcb12aba01e2c155cc2efd29b2213c95b18edaf6ed",
} as const;

const DIR = `${FileSystem.documentDirectory}ai/`;
const FILE = `${DIR}qwen2.5-0.5b-instruct-q4_0.gguf`;
const PART = `${FILE}.part`;
const RESUME_KEY = "ai_model_resume";
const OPT_OUT_KEY = "ai_model_opt_out"; // set by "Remove AI model"
// Start failures: "1" = failed once and a fresh copy was fetched; "2" = failed
// again, so stop (don't re-download 430 MB on every visit).
const FAILED_KEY = "ai_model_start_failed";
const MIN_FREE_BYTES = MODEL.bytes + 500_000_000; // the model plus headroom

export const sizeLabel = `${Math.round(MODEL.bytes / 1_000_000)} MB`;

/** Plain filesystem path, as llama.cpp wants it (no file:// scheme). */
export const modelPath = () => decodeURI(FILE.replace(/^file:\/\//, ""));

// ---------------------------------------------------------------------------
// State, shared by the prefetcher and the Ask AI screen.
// ---------------------------------------------------------------------------

export type ModelStatus =
  | { kind: "unknown" }
  | { kind: "ready" }
  | { kind: "downloading"; progress: number }
  | { kind: "waiting"; reason: "wifi" | "storage" | "removed" } // not fetching, and why
  | { kind: "failed"; message: string }
  // Can't run here: a 32-bit phone (retry: false), or it failed to start twice
  // (retry: true — the resident can try again by hand).
  | { kind: "unsupported"; retry: boolean };

let status: ModelStatus = { kind: "unknown" };
const listeners = new Set<() => void>();
const set = (s: ModelStatus) => {
  status = s;
  listeners.forEach((l) => l());
};

export function useModelStatus(): ModelStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status
  );
}

export async function isModelReady(): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(FILE);
    return info.exists && !info.isDirectory && info.size === MODEL.bytes;
  } catch {
    return false;
  }
}

/** Called when a load fails: the file on disk is bad, so forget it. */
export async function discardModel(): Promise<void> {
  await stopTask();
  await FileSystem.deleteAsync(FILE, { idempotent: true });
  await FileSystem.deleteAsync(PART, { idempotent: true });
  await AsyncStorage.removeItem(RESUME_KEY);
  set({ kind: "unknown" });
}

/** "Remove AI model": delete it and stop fetching it automatically. */
export async function removeModel(): Promise<void> {
  await AsyncStorage.setItem(OPT_OUT_KEY, "1");
  await discardModel();
  set({ kind: "waiting", reason: "removed" });
}

/** The model failed to load (llm.ts). Fetch a clean copy once, then give up. */
export async function noteLoadFailed(): Promise<void> {
  const before = await AsyncStorage.getItem(FAILED_KEY);
  await discardModel().catch(() => {});
  if (!before) {
    await AsyncStorage.setItem(FAILED_KEY, "1");
    prefetchModel(); // maybe the file was bad: one fresh copy, Wi-Fi only
  } else {
    await AsyncStorage.setItem(FAILED_KEY, "2");
    set({ kind: "unsupported", retry: true });
  }
}

export async function noteLoadOk(): Promise<void> {
  await AsyncStorage.removeItem(FAILED_KEY);
}

/** Not for this phone: say so, and don't keep a model it can't use. */
async function blockIfUnsupported(): Promise<boolean> {
  if (await canRunAi()) return false;
  await FileSystem.deleteAsync(FILE, { idempotent: true }).catch(() => {});
  await FileSystem.deleteAsync(PART, { idempotent: true }).catch(() => {});
  set({ kind: "unsupported", retry: false });
  return true;
}

// ---------------------------------------------------------------------------
// The background download.
// ---------------------------------------------------------------------------

/**
 * Where to pick up from. On Android the resume token is simply the byte count
 * already on disk, so the partial file alone is enough — even after the app
 * was killed mid-download. iOS needs the opaque token saved at the last pause.
 */
async function resumeDataFor(): Promise<string | undefined> {
  const part = await FileSystem.getInfoAsync(PART);
  if (!part.exists || !part.size) return undefined;
  if (Platform.OS === "android") return part.size < MODEL.bytes ? String(part.size) : undefined;
  const saved = await AsyncStorage.getItem(RESUME_KEY);
  return saved ? (JSON.parse(saved) as { resumeData?: string }).resumeData : undefined;
}

let task: FileSystem.DownloadResumable | null = null;
let running = false;
let watching = false;
let lastProgressAt = 0;

const onProgress = (p: FileSystem.DownloadProgressData) => {
  // The callback fires many times a second; re-render the UI at most ~4x/s.
  const now = Date.now();
  if (now - lastProgressAt < 250) return;
  lastProgressAt = now;
  const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : MODEL.bytes;
  set({ kind: "downloading", progress: Math.min(1, p.totalBytesWritten / total) });
};

async function stopTask(): Promise<void> {
  const t = task;
  task = null;
  if (!t) return;
  try {
    // Pausing yields resume data; keep it so a later run continues, not restarts.
    const paused = await t.pauseAsync();
    await AsyncStorage.setItem(RESUME_KEY, JSON.stringify(paused));
  } catch {}
}

async function run(opts: { allowCellular: boolean }): Promise<void> {
  if (running) return;
  running = true;
  try {
    if (await isModelReady()) {
      set({ kind: "ready" });
      return;
    }
    const net = await NetInfo.fetch();
    if (!opts.allowCellular && net.type !== "wifi") {
      set({ kind: "waiting", reason: "wifi" });
      return;
    }
    const free = await FileSystem.getFreeDiskStorageAsync().catch(() => Infinity);
    if (free < MIN_FREE_BYTES) {
      set({ kind: "waiting", reason: "storage" });
      return;
    }

    await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
    const resume = await resumeDataFor();

    set({ kind: "downloading", progress: 0 });
    task = FileSystem.createDownloadResumable(MODEL.url, PART, {}, onProgress, resume);
    const res = resume ? await task.resumeAsync() : await task.downloadAsync();
    if (!task) return; // stopped (left Wi-Fi / removed) — stopTask saved resume data
    task = null;

    if (!res || res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res?.status ?? "?"}`);
    const info = await FileSystem.getInfoAsync(PART);
    if (!info.exists || info.size !== MODEL.bytes) {
      await FileSystem.deleteAsync(PART, { idempotent: true });
      await AsyncStorage.removeItem(RESUME_KEY);
      throw new Error("The download was incomplete.");
    }
    await FileSystem.moveAsync({ from: PART, to: FILE });
    await AsyncStorage.removeItem(RESUME_KEY);
    set({ kind: "ready" });
  } catch (e: any) {
    // A network drop mid-download lands here too: keep the resume data and let
    // the Wi-Fi watcher pick it up again.
    if (task) await stopTask();
    set({ kind: "failed", message: e?.message || "Download failed" });
  } finally {
    running = false;
  }
}

/** Pause on leaving Wi-Fi; continue when it is back. */
function watch() {
  if (watching) return;
  watching = true;
  NetInfo.addEventListener((s: NetInfoState) => {
    if (s.type === "wifi" && s.isConnected) {
      if (status.kind === "waiting" && status.reason === "wifi") prefetchModel();
      if (status.kind === "failed") prefetchModel();
    } else if (task && !allowCellularNow) {
      stopTask().then(() => set({ kind: "waiting", reason: "wifi" }));
    }
  });
}

let allowCellularNow = false;

/**
 * Make sure the model is (or is becoming) available. Safe to call often: it
 * no-ops when the model is ready, a download is running, or the resident
 * removed the model. Wi-Fi only.
 */
export async function prefetchModel(): Promise<void> {
  if (await blockIfUnsupported()) return;
  if ((await AsyncStorage.getItem(FAILED_KEY)) === "2") {
    set({ kind: "unsupported", retry: true });
    return;
  }
  watch();
  if (await AsyncStorage.getItem(OPT_OUT_KEY)) {
    if (!(await isModelReady())) set({ kind: "waiting", reason: "removed" });
    else set({ kind: "ready" });
    return;
  }
  allowCellularNow = false;
  await run({ allowCellular: false });
}

/** The resident asked for it explicitly ("Download now"): mobile data allowed. */
export async function downloadNow(): Promise<void> {
  if (await blockIfUnsupported()) return;
  watch();
  await AsyncStorage.removeItem(OPT_OUT_KEY);
  await AsyncStorage.removeItem(FAILED_KEY); // they asked: give it another go
  allowCellularNow = true;
  await run({ allowCellular: true });
}
