import { Composition } from "remotion";
import { OverlayComposition } from "@/composition/OverlayComposition";
import { COMPOSITION_ID, videoSettings } from "@/composition/video-settings";
import { parseProject } from "@/parser/parse";
import { SAMPLE_PROJECT } from "@/sample-project";

const sampleProject = parseProject(SAMPLE_PROJECT);

export const RemotionRoot: React.FC = () => (
  <Composition
    id={COMPOSITION_ID}
    component={OverlayComposition}
    defaultProps={{ project: sampleProject }}
    calculateMetadata={({ props }) => videoSettings(props.project)}
  />
);
