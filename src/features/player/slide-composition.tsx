"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from "remotion";
import type { Slide } from "@/features/courses/types";

export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_FPS = 30;

export type CompositionProps = {
  slides: Slide[];
  /** Length of each slide in frames, keyed by slideId. */
  durations: Record<string, number>;
};

/**
 * Runs inside the slide iframe. It only reacts to messages from the player and
 * toggles the "is-on" class that the generated slide CSS uses for reveals.
 */
const REVEAL_RUNTIME = `<script>
(function () {
  function apply(keys) {
    document.querySelectorAll("[data-reveal]").forEach(function (el) {
      el.classList.toggle("is-on", keys.indexOf(el.getAttribute("data-reveal")) !== -1);
    });
  }
  window.addEventListener("message", function (event) {
    var msg = event.data;
    if (msg && msg.type === "REVEAL" && Array.isArray(msg.keys)) apply(msg.keys);
  });
  window.parent.postMessage({ type: "SLIDE_READY" }, "*");
})();
</script>`;

const withRuntime = (html: string) =>
  html.includes("</body>") ? html.replace("</body>", `${REVEAL_RUNTIME}</body>`) : html + REVEAL_RUNTIME;

const SlideFrame = memo(function SlideFrame({ slide, duration }: { slide: Slide; duration: number }) {
  const frame = useCurrentFrame(); // relative to this slide's <Sequence>
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);

  const srcDoc = useMemo(() => withRuntime(slide.html), [slide.html]);

  // Spread reveals across the narration: the first appears right away, the rest evenly after.
  const keys = slide.revealKeys;
  const revealed = useMemo(() => {
    if (keys.length === 0) return [] as string[];
    const step = duration / (keys.length + 0.5);
    const count = Math.min(keys.length, Math.floor(frame / step) + 1);
    return keys.slice(0, count);
  }, [frame, keys, duration]);

  const revealedSignature = revealed.join(",");

  const post = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: "REVEAL", keys: revealedSignature ? revealedSignature.split(",") : [] }, "*");
  }, [revealedSignature]);

  useEffect(() => {
    if (loaded) post();
  }, [loaded, post]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#05090f" }}>
      <iframe
        ref={iframeRef}
        title={slide.title || slide.slideId}
        srcDoc={srcDoc}
        onLoad={() => setLoaded(true)}
        // No allow-same-origin: generated markup must never reach the app's cookies or APIs.
        sandbox="allow-scripts"
        style={{ width: VIDEO_WIDTH, height: VIDEO_HEIGHT, border: 0, display: "block" }}
      />
      {slide.audioUrl ? <Audio src={slide.audioUrl} /> : null}
    </AbsoluteFill>
  );
});

export function CourseComposition({ slides, durations }: CompositionProps) {
  const timeline = useMemo(() => {
    let from = 0;
    return slides.map((slide) => {
      const duration = durations[slide.slideId] ?? VIDEO_FPS * 6;
      const entry = { slide, from, duration };
      from += duration;
      return entry;
    });
  }, [slides, durations]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#05090f" }}>
      {timeline.map(({ slide, from, duration }) => (
        <Sequence key={slide.slideId} from={from} durationInFrames={duration}>
          <SlideFrame slide={slide} duration={duration} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

export const totalFrames = (slides: Slide[], durations: Record<string, number>) =>
  Math.max(VIDEO_FPS, slides.reduce((sum, slide) => sum + (durations[slide.slideId] ?? VIDEO_FPS * 6), 0));
