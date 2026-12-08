import { cn } from "@/lib/utils";

type Clip = { label: string; start: number; width: number };
type Track = { name: string; tool: string; color: string; clips: Clip[] };

// Positions are percentages of a 45 second timeline.
const TRACKS: Track[] = [
  {
    name: "Outline",
    tool: "Gemini or Llama 3.3",
    color: "bg-track-outline",
    clips: [{ label: "Chapters and points", start: 0, width: 16 }],
  },
  {
    name: "Slide code",
    tool: "Qwen3 Coder",
    color: "bg-track-script",
    clips: [
      { label: "Chapter 1", start: 16, width: 22 },
      { label: "Chapter 2", start: 38, width: 22 },
      { label: "Chapter 3", start: 60, width: 22 },
    ],
  },
  {
    name: "Voice-over",
    tool: "Kokoro, runs locally",
    color: "bg-track-voice",
    clips: [
      { label: "Narration 1", start: 20, width: 22 },
      { label: "Narration 2", start: 42, width: 22 },
      { label: "Narration 3", start: 64, width: 22 },
    ],
  },
  {
    name: "Video",
    tool: "Remotion player",
    color: "bg-track-slides",
    clips: [{ label: "Slides, reveals and audio in sync", start: 24, width: 74 }],
  },
];

const TICKS = ["00:00", "00:15", "00:30", "00:45"];

const LABEL_W = "w-[5.5rem] sm:w-[8.5rem]";
const LANE_OFFSET = "left-[calc(5.5rem+0.75rem)] sm:left-[calc(8.5rem+0.75rem)]";

export function PipelineTimeline({ className }: { className?: string }) {
  return (
    <figure className={cn("rounded-xl border border-border bg-card/60 p-4 sm:p-5", className)}>
      <figcaption className="sr-only">
        How a course is built: outline, slide code per chapter, voice-over per chapter, then the finished video.
      </figcaption>

      <div className="relative space-y-2">
        <div className="flex gap-3" aria-hidden="true">
          <div className={cn("shrink-0", LABEL_W)} />
          <div className="relative h-5 flex-1 border-b border-border font-mono text-[11px] text-muted-foreground">
            {TICKS.map((tick, index) => (
              <span
                key={tick}
                className="absolute top-0"
                style={{
                  left: `${(index / (TICKS.length - 1)) * 100}%`,
                  transform: index === TICKS.length - 1 ? "translateX(-100%)" : undefined,
                }}
              >
                {tick}
              </span>
            ))}
          </div>
        </div>

        {TRACKS.map((track) => (
          <TrackRow key={track.name} track={track} />
        ))}

        <div className={cn("pointer-events-none absolute top-0 bottom-0 right-0", LANE_OFFSET)} aria-hidden="true">
          <div className="playhead absolute top-0 bottom-0 w-px bg-primary shadow-[0_0_12px_var(--primary)]">
            <span className="absolute -top-0.5 left-1/2 size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-primary" />
          </div>
        </div>
      </div>
    </figure>
  );
}

function TrackRow({ track }: { track: Track }) {
  return (
    <div className="flex items-stretch gap-3">
      <div className={cn("flex shrink-0 flex-col justify-center leading-tight", LABEL_W)}>
        <span className="text-sm font-medium">{track.name}</span>
        <span className="hidden text-xs text-muted-foreground sm:block">{track.tool}</span>
      </div>
      <div className="relative h-10 flex-1 rounded-md bg-background/60">
        {track.clips.map((clip) => (
          <div
            key={clip.label}
            className={cn(
              "clip absolute top-1 bottom-1 flex items-center overflow-hidden rounded px-2 text-xs font-medium text-background",
              track.color,
            )}
            style={{ left: `${clip.start}%`, width: `${clip.width}%`, animationDelay: `${clip.start * 0.045}s` }}
            title={`${track.name}: ${clip.label}`}
          >
            <span className="truncate">{clip.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
