import { Expansion, DURATION, FPS as EXP_FPS } from "./Expansion.tsx";
import { Composition, Still } from "remotion";
import { Film, type FilmProps } from "./Film.tsx";
import { FPS, makePlan } from "./plan.ts";
import { Thumbnail } from "./scenes.tsx";

export function Root() {
  return (
    <>
      <Composition
        id="Countersign"
        component={Film}
        width={1920}
        height={1080}
        fps={FPS}
        durationInFrames={FPS * 90}
        defaultProps={{ captions: true } satisfies FilmProps}
        calculateMetadata={async ({ props }) => {
          const plan = await makePlan();
          return { durationInFrames: plan.total, props: { ...props, plan } };
        }}
      />
      <Composition id="Expansion" component={Expansion} width={1080} height={1350} fps={EXP_FPS} durationInFrames={DURATION}/>
      <Still id="Thumbnail" component={Thumbnail} width={1920} height={1080} />
    </>
  );
}
