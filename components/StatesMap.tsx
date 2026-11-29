export type StatesMapShape = {
  id: string;
  d: string;
  bounds?: { minX: number; maxX: number; minY: number; maxY: number };
};

export type StatesMapLabel = { x: number; y: number; lines: string[] };
export type StatesMapFrame = { viewBox: string; width: number; height: number };

const NEUTRAL = "#efe6d8";
const NEUTRAL_STROKE = "#c4a574";

function tiny(bounds: StatesMapShape["bounds"]): boolean {
  if (!bounds) return false;
  return bounds.maxX - bounds.minX < 28 || bounds.maxY - bounds.minY < 28;
}

export function StatesMap({
  frame,
  shapes,
  fills,
  strokes,
  labels,
  highlightId,
  selectedIds,
  interactive,
  dimIds,
  masteredIds,
  showLabels,
  homeId,
  fit,
  onSelect,
}: {
  frame: StatesMapFrame;
  shapes: StatesMapShape[];
  fills?: Record<string, string>;
  strokes?: Record<string, string>;
  labels?: Record<string, StatesMapLabel>;
  highlightId?: string | null;
  selectedIds?: readonly string[];
  interactive?: boolean;
  dimIds?: readonly string[];
  /** When set, only these states use their region color. The rest stay blank. */
  masteredIds?: readonly string[];
  showLabels?: boolean;
  homeId?: string | null;
  fit?: boolean;
  onSelect?: (id: string) => void;
}) {
  const solo = fit && shapes.length === 1 ? shapes[0] : null;
  const transform = solo?.bounds
    ? fitTransform(solo.bounds, frame.width, frame.height)
    : null;
  return (
    <div className="states-map">
      <svg viewBox={frame.viewBox} role="img" aria-label="A map of the 50 states. North is up. Alaska and Hawaii are in the little boxes.">
        <rect x="0" y="0" width={frame.width} height={frame.height} fill="#e7f4fb" />
        {!solo ? (
          <g transform="translate(48 78)" aria-hidden="true">
            <circle r="22" fill="#fff" stroke="#1b2437" strokeWidth="3" />
            <polygon points="0,-16 4,-3 0,-6 -4,-3" fill="#e85d04" />
            <polygon points="0,16 4,3 0,6 -4,3" fill="#1b2437" />
            <text y="-28" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1b2437">N</text>
          </g>
        ) : null}
        <g transform={transform ?? undefined}>
          {shapes.map((shape) => {
            const dim = dimIds?.includes(shape.id);
            const lit = highlightId === shape.id;
            const selected = selectedIds?.includes(shape.id);
            const colored = !masteredIds || masteredIds.includes(shape.id);
            const label = showLabels ? labels?.[shape.id] : undefined;
            const name = label?.lines.join(" ");
            const clickable = !!interactive && !dim;
            const useHit = clickable && tiny(shape.bounds);
            const cx = shape.bounds ? (shape.bounds.minX + shape.bounds.maxX) / 2 : 0;
            const cy = shape.bounds ? (shape.bounds.minY + shape.bounds.maxY) / 2 : 0;
            return (
              <g key={shape.id} opacity={dim ? 0.35 : 1}>
                <path
                  d={shape.d}
                  fill={lit ? "#ffd0a8" : colored ? fills?.[shape.id] ?? NEUTRAL : NEUTRAL}
                  stroke={lit ? "#e85d04" : selected ? "#1b7f5a" : strokes?.[shape.id] ?? NEUTRAL_STROKE}
                  strokeWidth={lit || selected ? 3 : 1.4}
                  pointerEvents={useHit ? "none" : undefined}
                  role={clickable && !useHit ? "button" : undefined}
                  tabIndex={clickable && !useHit ? 0 : undefined}
                  aria-label={name ?? "State shape"}
                  aria-pressed={clickable && !useHit ? !!selected : undefined}
                  onClick={clickable && !useHit ? () => onSelect?.(shape.id) : undefined}
                  onKeyDown={clickable && !useHit ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect?.(shape.id);
                    }
                  } : undefined}
                  style={{ cursor: clickable && !useHit ? "pointer" : "default" }}
                />
                {useHit ? (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="16"
                    fill="transparent"
                    role="button"
                    tabIndex={0}
                    aria-label={name ?? "State shape"}
                    aria-pressed={!!selected}
                    onClick={() => onSelect?.(shape.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect?.(shape.id);
                      }
                    }}
                    style={{ cursor: "pointer" }}
                  />
                ) : null}
                {label ? (
                  <text x={label.x} y={label.y} textAnchor="middle" fontSize="11" fontWeight="800" fill="#1b2437" stroke="#fff" strokeWidth="3" paintOrder="stroke" pointerEvents="none">
                    {label.lines.map((line, index) => (
                      <tspan key={line} x={label.x} dy={index === 0 ? 0 : 12}>{line}</tspan>
                    ))}
                  </text>
                ) : null}
                {homeId === shape.id && label ? (
                  <text x={label.x} y={label.y - 14} textAnchor="middle" fontSize="16" pointerEvents="none">★</text>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

function fitTransform(bounds: { minX: number; maxX: number; minY: number; maxY: number }, width: number, height: number): string {
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min((width * 0.7) / w, (height * 0.7) / h);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return `translate(${width / 2} ${height / 2}) scale(${scale}) translate(${-cx} ${-cy})`;
}
