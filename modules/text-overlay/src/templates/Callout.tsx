import React, { useId } from "react";
import { AbsoluteFill } from "remotion";
import {
  mainTextStyle,
  panelColor,
  placedStyle,
  useOverlayTransition,
  type TemplateProps,
} from "@/templates/shared";

export const Callout: React.FC<TemplateProps<"callout">> = ({
  overlay,
  theme,
}) => {
  const { visible, motion, title } = useOverlayTransition(overlay);
  const arrowheadId = useId();

  if (!visible) {
    return null;
  }

  const labelStyle = mainTextStyle(overlay, theme, {
    display: "inline-block",
    fontSize: overlay.fontSize,
    fontWeight: 500,
    backgroundColor: panelColor(overlay, theme),
    padding: "8px 16px",
    borderRadius: 6,
    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.3)",
    whiteSpace: "nowrap",
  });

  // Calculate arrow path if needed
  let arrowPath: string | null = null;
  if (overlay.arrow && overlay.arrow_target) {
    const [x, y] = overlay.position;
    const [targetX, targetY] = overlay.arrow_target;
    // Arrow starts from the label position and goes to the target
    // We'll offset the start to account for the label size
    const startX = x + 30; // Approximate center of label
    const startY = y + 20;
    arrowPath = `M ${startX} ${startY} L ${targetX} ${targetY}`;
  }

  return (
    <AbsoluteFill>
      {/* Arrow SVG layer */}
      {arrowPath && (
        <svg
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            opacity: motion.opacity,
          }}
        >
          <defs>
            <marker
              id={arrowheadId}
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3.5, 0 7"
                fill={theme.accent}
              />
            </marker>
          </defs>
          <path
            d={arrowPath}
            stroke={theme.accent}
            strokeWidth="3"
            fill="none"
            markerEnd={`url(#${arrowheadId})`}
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Label */}
      <div style={placedStyle(overlay.position, motion)}>
        <div style={labelStyle}>{title}</div>
      </div>
    </AbsoluteFill>
  );
};
