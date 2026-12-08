"use client";

import { Player } from "@remotion/player";
import { useMemo } from "react";
import type { Slide } from "@/features/courses/types";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CourseComposition,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  totalFrames,
  type CompositionProps,
} from "./slide-composition";

type Props = {
  slides: Slide[];
  durations: Record<string, number>;
  ready: boolean;
};

export function CoursePlayer({ slides, durations, ready }: Props) {
  const inputProps = useMemo<CompositionProps>(() => ({ slides, durations }), [slides, durations]);

  if (!ready) return <Skeleton className="aspect-video w-full rounded-xl" />;

  return (
    <Player
      // Remotion is free for individuals and teams of up to three. Larger companies need a licence.
      acknowledgeRemotionLicense
      component={CourseComposition}
      inputProps={inputProps}
      durationInFrames={totalFrames(slides, durations)}
      compositionWidth={VIDEO_WIDTH}
      compositionHeight={VIDEO_HEIGHT}
      fps={VIDEO_FPS}
      controls
      clickToPlay
      style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 12, overflow: "hidden" }}
    />
  );
}
