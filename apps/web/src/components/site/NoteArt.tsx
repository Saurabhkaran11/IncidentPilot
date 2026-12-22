/**
 * Cover art for the field notes: one small diagram per note, all drawn from
 * the same kit. Same slate ground, same faint survey grid, white strokes of
 * one width (1.5px at any size, via non-scaling strokes), blue for the idea
 * the note is about, and orange only where the note is about time.
 *
 * The essential shapes sit inside x 110-290 and y 60-190 of the 400x250
 * frame, because the frame is cropped differently by each layout: a tall
 * crop in the side cards, a wide one in a note's banner.
 *
 * Decorative: the note's title says what it is, so the art is hidden from
 * assistive technology. Inside an element with the class `await-draw` the
 * art waits, then settles in when that class is removed (see `.art` in
 * site.css).
 */

import { useId } from 'react';

export type NoteArtKind = 'lens' | 'timer' | 'threshold';

const W = 400;
const H = 250;
const CX = 200;
const CY = 125;

function Grid() {
  return (
    <g className="art-grid">
      {[80, 160, 240, 320].map((x) => (
        <line key={`v${x}`} x1={x} y1={0} x2={x} y2={H} />
      ))}
      {[62.5, 125, 187.5].map((y) => (
        <line key={`h${y}`} x1={0} y1={y} x2={W} y2={y} />
      ))}
    </g>
  );
}

/* ------------------------------------------------- the investigator reads */

/** Log entries: a short timestamp, then a message of varying length. */
const LOG_ROWS = [
  [18, 120],
  [18, 64],
  [18, 150],
  [18, 96],
  [18, 132],
  [18, 78],
  [18, 140],
  [18, 104],
].map(([stamp, message], index) => ({ y: 69 + index * 16, stamp, message }));

function LogLines() {
  return (
    <>
      {LOG_ROWS.map(({ y, stamp, message }) => (
        <g key={y}>
          <line x1={92} y1={y} x2={92 + stamp} y2={y} />
          <line x1={120} y1={y} x2={120 + message} y2={y} />
          <line x1={252} y1={y} x2={252 + message * 0.5} y2={y} />
        </g>
      ))}
    </>
  );
}

function Lens() {
  const r = 46;
  const clip = `lens-${useId().replace(/:/g, '')}`;
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <circle cx={CX} cy={CY} r={r} />
        </clipPath>
      </defs>
      <g className="art-lines art-quiet">
        <LogLines />
      </g>
      <g className="art-focal">
        <circle className="art-fill-blue" cx={CX} cy={CY} r={r} />
        {/* Inside the lens the same lines are read, not changed: they come up brighter. */}
        <g className="art-line-strong" clipPath={`url(#${clip})`}>
          <LogLines />
        </g>
        <circle className="art-ring" cx={CX} cy={CY} r={r} />
        {/* The shield: it may look, it may not write. */}
        <path
          className="art-shield"
          d={`M${CX} ${CY - 20} l16 6 v11 c0 10 -7 17 -16 21 c-9 -4 -16 -11 -16 -21 v-11 z`}
        />
        <circle className="art-dot-white" cx={CX} cy={CY - 1} r={3.2} />
      </g>
    </>
  );
}

/* ----------------------------------------------------- the ten-minute plan */

function point(angleDeg: number, radius: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: CX + Math.cos(a) * radius, y: CY + Math.sin(a) * radius };
}

function Timer() {
  const r = 52;
  // Nine of the ten minutes have run: the arc stops one tick short of the top.
  const start = point(-90, r);
  const end = point(-90 + 324, r);
  return (
    <>
      <g className="art-lines art-quiet">
        {Array.from({ length: 10 }, (_, minute) => {
          const inner = point(-90 + minute * 36, 64);
          const outer = point(-90 + minute * 36, 72);
          return <line key={minute} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />;
        })}
        <circle cx={CX} cy={CY} r={r} />
      </g>
      <g className="art-focal">
        <path className="art-arc-warn" d={`M${start.x} ${start.y} A${r} ${r} 0 1 1 ${end.x} ${end.y}`} />
        <circle className="art-dot-warn" cx={end.x} cy={end.y} r={4.5} />
        {/* The hard stop: a bar across the ring at twelve o'clock. */}
        <line className="art-line-strong" x1={CX} y1={CY - r - 14} x2={CX} y2={CY - r + 14} />
        <line className="art-line-strong" x1={CX - 7} y1={CY - r - 14} x2={CX + 7} y2={CY - r - 14} />
        {/* The hand, pointing at the time left. */}
        <line className="art-line-strong" x1={CX} y1={CY} x2={point(-90 + 324, 30).x} y2={point(-90 + 324, 30).y} />
        <circle className="art-dot-white" cx={CX} cy={CY} r={3.2} />
      </g>
    </>
  );
}

/* --------------------------------------------- the agent that can stop */

function Threshold() {
  const stopX = 262;
  return (
    <>
      <g className="art-lines art-quiet">
        {/* The way it did not go: past the threshold, unwalked. */}
        <path className="art-dashed" d={`M${stopX + 12} ${CY} H330`} />
        {/* The threshold itself, with its marker at the top. */}
        <path className="art-dashed" d={`M${stopX + 6} 66 V184`} />
      </g>
      <g className="art-focal">
        <path className="art-flag" d={`M${stopX + 6} 60 h16 l-5 6 l5 6 h-16 z`} />
        {/* Evidence comes in from the left and branches. */}
        <path className="art-line-strong" d={`M100 ${CY} H140`} />
        <path className="art-line-strong" d={`M140 ${CY} C160 ${CY} 162 88 182 88 H214`} />
        <path className="art-line-strong" d={`M140 ${CY} C160 ${CY} 162 162 182 162 H224`} />
        <path className="art-line-blue" d={`M140 ${CY} H${stopX - 6}`} />
        {/* Two branches are contradicted and end; the third reaches the threshold and halts. */}
        <circle className="art-node-open" cx={218} cy={88} r={4} />
        <circle className="art-node-open" cx={228} cy={162} r={4} />
        <circle className="art-dot-white" cx={100} cy={CY} r={4} />
        <circle className="art-dot-white" cx={140} cy={CY} r={3.2} />
        <line className="art-line-blue" x1={stopX - 6} y1={CY - 9} x2={stopX - 6} y2={CY + 9} />
      </g>
    </>
  );
}

const ART: Record<NoteArtKind, () => React.JSX.Element> = { lens: Lens, timer: Timer, threshold: Threshold };

export function NoteArt({ kind }: { kind: NoteArtKind }) {
  const Motif = ART[kind];
  return (
    <svg
      className={`art art-${kind}`}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="art-ground" width={W} height={H} />
      <Grid />
      <Motif />
    </svg>
  );
}
