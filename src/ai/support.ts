import { installJsi } from "llama.rn";

/**
 * Can this phone run the on-device model at all? llama.rn ships 64-bit
 * engines only (arm64 phones, x86_64 emulators); on a 32-bit phone its native
 * install refuses straight away, without loading anything. Asked once per run.
 */
let cached: Promise<boolean> | null = null;

export const canRunAi = (): Promise<boolean> =>
  (cached ??= installJsi().then(
    () => true,
    () => false
  ));
