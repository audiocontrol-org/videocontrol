import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  continueRender,
  delayRender,
  cancelRender,
  getRemotionEnvironment,
} from "remotion";
import { getTransitionState } from "@/transitions";
import { highlight } from "@/utils/highlight";
import type { ParsedCodeOverlay, ParsedTransition } from "@/parser/parse";
import type { Theme } from "@/parser/schema";
import { getPositionStyles, monoFontStyles } from "@/templates/shared";

export interface CodeProps {
  overlay: ParsedCodeOverlay;
  /** How error messages refer to this overlay: its id, or its position */
  name: string;
  theme: Theme;
  defaultTransition?: ParsedTransition;
  defaultStyle?: Record<string, string | number>;
}

const errorStyle: React.CSSProperties = {
  ...monoFontStyles,
  justifyContent: "center",
  padding: 40,
  fontSize: 36,
  color: "#FFFFFF",
  backgroundColor: "#7F1D1D",
};

export const Code: React.FC<CodeProps> = ({ overlay, name, defaultTransition, defaultStyle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [html, setHtml] = useState<string | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const [handle] = useState(() => delayRender("Loading syntax highlighting"));

  const transitionIn = overlay.transition?.in ?? defaultTransition?.in ?? "fade";
  const transitionOut = overlay.transition?.out ?? defaultTransition?.out ?? "fade";
  const transitionFrames = overlay.transitionInFrames;

  const codeText = overlay.title ?? "";

  useEffect(() => {
    // Set when the code or its settings change before highlighting finishes
    let superseded = false;
    const lang = overlay.syntax ?? "typescript";
    const theme = overlay.theme ?? "github-dark";

    const loadHighlighting = async () => {
      try {
        const highlighted = await highlight(codeText, lang, theme);
        if (superseded) return;
        setFailure(null);
        setHtml(highlighted);
        continueRender(handle);
      } catch (cause) {
        if (superseded) return;
        const reason = cause instanceof Error ? cause.message : String(cause);
        const error = new Error(
          `Overlay ${name}: cannot highlight code with syntax "${lang}" and theme "${theme}": ${reason}`
        );
        // The editor's preview shows the error
        setFailure(error);
        // A render stops here. The preview has no render to cancel, and
        // cancelRender would only throw where nothing catches it
        if (getRemotionEnvironment().isRendering) {
          cancelRender(error);
        }
      }
    };

    loadHighlighting();
    return () => {
      superseded = true;
    };
  }, [codeText, name, overlay.syntax, overlay.theme, handle]);

  // Release the render if the overlay is removed while still highlighting.
  // Not on a change of code or settings: the next highlight is still to come
  useEffect(() => () => continueRender(handle), [handle]);

  const state = getTransitionState({
    frame,
    startFrame: overlay.inFrame,
    endFrame: overlay.outFrame,
    transitionFrames,
    transitionIn,
    transitionOut,
    text: codeText,
    fps,
  });

  // Shown on every frame, so the preview does not wait for the overlay
  if (failure) {
    return (
      <AbsoluteFill style={errorStyle}>
        <div>{failure.message}</div>
      </AbsoluteFill>
    );
  }

  if (!state.visible || !html) {
    return null;
  }

  const positionStyles = getPositionStyles(overlay.position, "center");

  // Handle the transform from position preset vs transition
  const baseTransform = positionStyles.transform || "";
  const transitionTransform = state.transform !== "none" ? state.transform : "";
  const combinedTransform = [baseTransform, transitionTransform].filter(Boolean).join(" ");

  const containerStyle: React.CSSProperties = {
    ...positionStyles,
    opacity: state.opacity,
    transform: combinedTransform || undefined,
    maxWidth: "80%",
  };

  const codeContainerStyle: React.CSSProperties = {
    ...monoFontStyles,
    fontSize: overlay.fontSize ?? 18,
    backgroundColor: overlay.backgroundColor ?? "rgba(30, 30, 30, 0.95)",
    borderRadius: 12,
    padding: "24px 32px",
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
    overflow: "hidden",
    ...(defaultStyle as React.CSSProperties),
    ...(overlay.style as React.CSSProperties),
  };

  return (
    <AbsoluteFill>
      <div style={containerStyle}>
        <div
          style={codeContainerStyle}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </AbsoluteFill>
  );
};
