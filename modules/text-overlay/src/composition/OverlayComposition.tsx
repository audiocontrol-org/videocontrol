import React from "react";
import { AbsoluteFill } from "remotion";
import { COMPOSITION_CLASS, ISOLATION_CSS } from "@/composition/isolation";
import { Title, LowerThird, Callout, Code, Parameter } from "@/templates";
import type {
  ParsedProject,
  ParsedOverlay,
  ParsedTitleOverlay,
  ParsedLowerThirdOverlay,
  ParsedCalloutOverlay,
  ParsedCodeOverlay,
  ParsedParameterOverlay,
  ParsedTransition,
} from "@/parser/parse";
import type { Theme } from "@/parser/schema";

export interface OverlayCompositionProps {
  project: ParsedProject;
}

export const OverlayComposition: React.FC<OverlayCompositionProps> = ({ project }) => {
  const { theme, defaults, overlays } = project;

  return (
    <AbsoluteFill
      className={COMPOSITION_CLASS}
      style={{ backgroundColor: "transparent" }}
    >
      <style>{ISOLATION_CSS}</style>
      {overlays.map((overlay, index) => (
        <OverlayRenderer
          key={overlay.id ?? `overlay-${index}`}
          name={overlay.id ?? `#${index + 1}`}
          overlay={overlay}
          theme={theme}
          defaultTransition={defaults.transition}
          defaultStyle={defaults.style}
        />
      ))}
    </AbsoluteFill>
  );
};

interface OverlayRendererProps {
  /** The overlay's id, or its position, as parse errors name it */
  name: string;
  overlay: ParsedOverlay;
  theme: Theme;
  defaultTransition?: ParsedTransition;
  defaultStyle?: Record<string, string | number>;
}

const OverlayRenderer: React.FC<OverlayRendererProps> = ({
  name,
  overlay,
  theme,
  defaultTransition,
  defaultStyle,
}) => {
  switch (overlay.type) {
    case "title":
      return (
        <Title
          overlay={overlay as ParsedTitleOverlay}
          theme={theme}
          defaultTransition={defaultTransition}
          defaultStyle={defaultStyle}
        />
      );

    case "lower-third":
      return (
        <LowerThird
          overlay={overlay as ParsedLowerThirdOverlay}
          theme={theme}
          defaultTransition={defaultTransition}
          defaultStyle={defaultStyle}
        />
      );

    case "callout":
      return (
        <Callout
          overlay={overlay as ParsedCalloutOverlay}
          theme={theme}
          defaultTransition={defaultTransition}
          defaultStyle={defaultStyle}
        />
      );

    case "code":
      return (
        <Code
          name={name}
          overlay={overlay as ParsedCodeOverlay}
          theme={theme}
          defaultTransition={defaultTransition}
          defaultStyle={defaultStyle}
        />
      );

    case "parameter":
      return (
        <Parameter
          overlay={overlay as ParsedParameterOverlay}
          theme={theme}
          defaultTransition={defaultTransition}
          defaultStyle={defaultStyle}
        />
      );

    default: {
      // TypeScript exhaustive check
      const _exhaustive: never = overlay;
      console.warn(`Unknown overlay type: ${(_exhaustive as ParsedOverlay).type}`);
      return null;
    }
  }
};
