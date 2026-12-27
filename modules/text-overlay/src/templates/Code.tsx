import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  cancelRender,
  getRemotionEnvironment,
} from "remotion";
import {
  monoFontStyles,
  panelColor,
  placedStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";
import { TEMPLATES } from "@/templates/template-info";
import { errorReason } from "@/utils/error-reason";
import { highlight } from "@/utils/highlight";

const { defaults } = TEMPLATES.code;

interface CodeProps extends TemplateProps<"code"> {
  /** How error messages refer to this overlay */
  name: string;
}

const errorStyle: React.CSSProperties = {
  ...monoFontStyles,
  justifyContent: "center",
  padding: 40,
  fontSize: 36,
  color: "#FFFFFF",
  backgroundColor: "#7F1D1D",
};

export const Code: React.FC<CodeProps> = ({ overlay, name, theme }) => {
  const { visible, motion } = useOverlayTransition(overlay);
  const [html, setHtml] = useState<string | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const [handle] = useState(() => delayRender("Loading syntax highlighting"));

  const { title: codeText = "", syntax, theme: codeTheme } = overlay;

  useEffect(() => {
    // Set when the code or its settings change before highlighting finishes
    let superseded = false;

    const loadHighlighting = async () => {
      try {
        const highlighted = await highlight(codeText, syntax, codeTheme);
        if (superseded) return;
        setFailure(null);
        setHtml(highlighted);
        continueRender(handle);
      } catch (cause) {
        if (superseded) return;
        const error = new Error(
          `Overlay ${name}: cannot highlight code with syntax "${syntax}" and theme "${codeTheme}": ${errorReason(cause)}`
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
  }, [codeText, name, syntax, codeTheme, handle]);

  // Release the render if the overlay is removed while still highlighting.
  // Not on a change of code or settings: the next highlight is still to come
  useEffect(() => () => continueRender(handle), [handle]);

  // Shown on every frame, so the preview does not wait for the overlay
  if (failure) {
    return (
      <AbsoluteFill style={errorStyle}>
        <div>{failure.message}</div>
      </AbsoluteFill>
    );
  }

  if (!visible || !html) {
    return null;
  }

  const containerStyle: React.CSSProperties = {
    ...placedStyle(overlay.position ?? defaults.position, motion),
    maxWidth: "80%",
  };

  const codeContainerStyle: React.CSSProperties = {
    ...monoFontStyles,
    fontSize: overlay.fontSize ?? defaults.fontSize,
    backgroundColor: panelColor(overlay, theme),
    borderRadius: 12,
    padding: "24px 32px",
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
    overflow: "hidden",
    ...overlay.style,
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
