import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * Free, local voice-over using Kokoro (82M parameter open-weight model, Apache-2.0).
 * The model downloads from Hugging Face on first use (~90 MB) and runs on CPU.
 */

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

type KokoroInstance = {
  generate(text: string, options: { voice: string }): Promise<{ save(path: string): Promise<void> | void }>;
};

let modelPromise: Promise<KokoroInstance> | undefined;

function loadModel(): Promise<KokoroInstance> {
  modelPromise ??= import("kokoro-js")
    .then(({ KokoroTTS }) => KokoroTTS.from_pretrained(MODEL_ID, { dtype: "q8", device: "cpu" }))
    .then((model) => model as unknown as KokoroInstance)
    .catch((error) => {
      modelPromise = undefined; // allow a retry on the next request
      throw error;
    });
  return modelPromise;
}

export type SynthesizedAudio = {
  buffer: Buffer;
  extension: "wav";
  contentType: "audio/wav";
};

/** Returns null when voice-over is disabled (TTS_PROVIDER=none). */
export async function synthesizeSpeech(text: string): Promise<SynthesizedAudio | null> {
  const { TTS_PROVIDER, KOKORO_VOICE } = env();
  if (TTS_PROVIDER === "none") return null;

  const model = await loadModel();
  const audio = await model.generate(text, { voice: KOKORO_VOICE });

  const file = path.join(tmpdir(), `kokoro-${randomUUID()}.wav`);
  try {
    await audio.save(file);
    return { buffer: await readFile(file), extension: "wav", contentType: "audio/wav" };
  } finally {
    await rm(file, { force: true });
  }
}
