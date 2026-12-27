import React from "react";
import { AbsoluteFill } from "remotion";
import { COMPOSITION_CLASS, ISOLATION_CSS } from "@/composition/isolation";
import type { ParsedOverlay, ParsedProject } from "@/parser/parse";
import type { Theme } from "@/parser/schema";
import { Title, LowerThird, Callout, Code, Parameter } from "@/templates";
import { overlayName } from "@/utils/overlay-name";

/** A type, not an interface, because Remotion takes only those as props. */
export type OverlayCompositionProps = {
  project: ParsedProject;
};

export const OverlayComposition: React.FC<OverlayCompositionProps> = ({
  project,
}) => (
  <AbsoluteFill
    className={COMPOSITION_CLASS}
    style={{ backgroundColor: "transparent" }}
  >
    <style>{ISOLATION_CSS}</style>
    {project.overlays.map((overlay, index) => {
      const name = overlayName(overlay.id, index);
      return (
        <OverlayRenderer
          key={name}
          name={name}
          overlay={overlay}
          theme={project.theme}
        />
      );
    })}
  </AbsoluteFill>
);

interface OverlayRendererProps {
  /** What error messages call the overlay */
  name: string;
  overlay: ParsedOverlay;
  theme: Theme;
}

const OverlayRenderer: React.FC<OverlayRendererProps> = ({
  name,
  overlay,
  theme,
}) => {
  switch (overlay.type) {
    case "title":
      return <Title overlay={overlay} theme={theme} />;
    case "lower-third":
      return <LowerThird overlay={overlay} theme={theme} />;
    case "callout":
      return <Callout overlay={overlay} theme={theme} />;
    case "code":
      return <Code name={name} overlay={overlay} theme={theme} />;
    case "parameter":
      return <Parameter overlay={overlay} theme={theme} />;
  }
};
