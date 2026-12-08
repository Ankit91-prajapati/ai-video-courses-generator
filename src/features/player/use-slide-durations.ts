"use client";

import { useEffect, useState } from "react";
import type { Slide } from "@/features/courses/types";
import { VIDEO_FPS } from "./slide-composition";

const LOAD_TIMEOUT_MS = 6000;
const MIN_SECONDS = 3;

/** Rough speaking time when there is no audio file: about 2.6 words a second. */
const estimateSeconds = (narration: string) =>
  Math.max(MIN_SECONDS, Math.ceil(narration.split(/\s+/).filter(Boolean).length / 2.6) + 1);

function audioSeconds(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new window.Audio();
    const finish = (value: number | null) => {
      window.clearTimeout(timer);
      audio.removeAttribute("src");
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), LOAD_TIMEOUT_MS);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

/** Frames per slide, based on real audio length when available. */
export function useSlideDurations(slides: Slide[]) {
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);

  const signature = slides.map((slide) => `${slide.slideId}:${slide.audioUrl ?? ""}`).join("|");

  useEffect(() => {
    let cancelled = false;
    setReady(false);

    Promise.all(
      slides.map(async (slide) => {
        const seconds = slide.audioUrl ? await audioSeconds(slide.audioUrl) : null;
        const length = (seconds ?? estimateSeconds(slide.narration)) + 0.4; // short pause between slides
        return [slide.slideId, Math.max(VIDEO_FPS, Math.ceil(length * VIDEO_FPS))] as const;
      }),
    ).then((entries) => {
      if (cancelled) return;
      setDurations(Object.fromEntries(entries));
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
    // `signature` captures every input that matters; `slides` identity changes on each refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return { durations, ready };
}
