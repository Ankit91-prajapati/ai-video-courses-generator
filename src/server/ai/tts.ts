
import { env } from "@/lib/env";

export type SynthesizedAudio = {
  buffer: Buffer;
  extension: "wav";
  contentType: "audio/wav";
};

/**
 * FonadaLabs Klone V3 Flash TTS.
 * API key stays on the server.
 */
export async function synthesizeSpeech(
  text: string
): Promise<SynthesizedAudio | null> {
  const config = env();

  if (config.TTS_PROVIDER === "none") {
    return null;
  }

  if (config.TTS_PROVIDER !== "fonadalabs") {
    throw new Error(
      `Unsupported TTS provider: ${config.TTS_PROVIDER}`
    );
  }

  const apiKey = config.FONADALABS_API_KEY;
  const shareId = config.FONADALABS_VOICE_ID;

  if (!apiKey || !shareId) {
    throw new Error(
      "FonadaLabs API key and voice share ID are required."
    );
  }

  const normalizedText = text.trim();

  if (!normalizedText) {
    throw new Error("TTS text cannot be empty.");
  }

  if (normalizedText.length > 5000) {
    throw new Error("FonadaLabs supports up to 5000 characters per request.");
  }

  const form = new FormData();

  form.append("model", config.FONADALABS_MODEL || "klone_v3_flash");
  form.append("share_id", shareId);
  form.append("language", config.FONADALABS_LANGUAGE || "english");
  form.append("text", normalizedText);
  form.append("output_audio_codec", "wav");

  const response = await fetch(
    "https://api.fonada.ai/v1/text-to-speech",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    }
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    const detail = errorBody?.detail;

    const message =
      typeof detail === "string"
        ? detail
        : detail?.message ||
          detail?.error ||
          `FonadaLabs request failed (${response.status})`;

    throw new Error(
      `FonadaLabs TTS error: ${message}`
    );
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("audio/")) {
    throw new Error(
      `Unexpected FonadaLabs response content type: ${contentType}`
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!buffer.length) {
    throw new Error("FonadaLabs returned empty audio.");
  }

  return {
    buffer,
    extension: "wav",
    contentType: "audio/wav",
  };
}
