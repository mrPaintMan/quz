import { useId, type SVGProps } from "react";
import type { AnswerOf } from "@convex/answers/answerContent";
import { PAPER_HEX, penHex, type PenColour } from "./penColours";

type Stroke = AnswerOf<"drawing">["strokes"][number];

// The canvas is 4:3; points are stored as 0–1 of its width and height (D62).
export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 300;
const PEN_WIDTH = 5;
// Wide enough to rub out a line with a finger without hunting for it (D83).
const ERASER_WIDTH = 24;

// A stroke as an SVG path; a single point is drawn as a dot.
export function strokePath(points: number[]): string {
  const at = (index: number) => `${points[index] * CANVAS_WIDTH} ${points[index + 1] * CANVAS_HEIGHT}`;
  if (points.length < 4) return points.length < 2 ? "" : `M ${at(0)} l 0.1 0`;
  const rest = [];
  for (let index = 2; index < points.length - 1; index += 2) rest.push(`L ${at(index)}`);
  return `M ${at(0)} ${rest.join(" ")}`;
}

// One stroke in its pen's ink, round at its ends and corners; the eraser's is a wide band of paper.
export function StrokePath({ points, colour }: { points: number[]; colour: PenColour }) {
  const width = colour === "eraser" ? ERASER_WIDTH : PEN_WIDTH;
  return <path d={strokePath(points)} fill="none" stroke={penHex(colour)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

// A team's drawing on white paper, the same on the phone and the TV at any size. The strokes are
// kept to the paper, so a rub into a corner can't paint over its rounded edge (D83).
export function DrawingPicture({ strokes, label, ...props }: { strokes: Stroke[]; label: string } & SVGProps<SVGSVGElement>) {
  const paperId = `paper-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`} role="img" aria-label={label} {...props}>
      <clipPath id={paperId}>
        <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} rx={8} />
      </clipPath>
      <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} rx={8} fill={PAPER_HEX} />
      <g clipPath={`url(#${paperId})`}>
        {strokes.map((stroke, index) => (
          <StrokePath key={index} points={stroke.points} colour={stroke.colour} />
        ))}
        {props.children}
      </g>
    </svg>
  );
}
