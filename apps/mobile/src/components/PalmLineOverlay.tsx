import React from "react";
import Svg, { Path } from "react-native-svg";
import type { PalmLineOverlay as Overlay, Point } from "@palm/shared";
import { palette } from "../lib/theme";

interface Props {
  overlay: Overlay;
  width: number;
  height: number;
}

function pointsToPath(points: Point[], w: number, h: number): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  if (!first) return "";
  const moveTo = `M ${first.x * w} ${first.y * h}`;
  const lineTos = rest.map((p) => `L ${p.x * w} ${p.y * h}`).join(" ");
  return `${moveTo} ${lineTos}`;
}

const COLORS: Record<keyof Overlay, string> = {
  heart: palette.gold,
  head: palette.goldSoft,
  life: palette.accent,
  fate: palette.inkDim,
  sun: palette.goldSoft,
};

export function PalmLineOverlay({ overlay, width, height }: Props) {
  const lines: Array<[keyof Overlay, Point[] | undefined]> = [
    ["heart", overlay.heart],
    ["head", overlay.head],
    ["life", overlay.life],
    ["fate", overlay.fate],
    ["sun", overlay.sun],
  ];
  return (
    <Svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0 }}
      pointerEvents="none"
    >
      {lines.map(([name, pts]) => {
        if (!pts || pts.length < 2) return null;
        return (
          <Path
            key={name}
            d={pointsToPath(pts, width, height)}
            stroke={COLORS[name]}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity={0.9}
          />
        );
      })}
    </Svg>
  );
}
