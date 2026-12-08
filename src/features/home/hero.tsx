import { Composer } from "./composer";
import { PipelineTimeline } from "./pipeline-timeline";

export function Hero() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-12 pb-10 sm:pt-20">
      <div className="max-w-2xl">
        <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
          Describe a topic. Get a narrated video course.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          VidCourse writes the outline, builds animated slides and records the voice-over. You review each chapter as a
          finished video.
        </p>
      </div>

      <div className="mt-10 max-w-2xl">
        <Composer />
      </div>

      <PipelineTimeline className="mt-14" />
    </section>
  );
}
