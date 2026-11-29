/**
 * Build lib/content/states-paths.ts from the public-domain Census cartographic
 * boundaries redistributed by us-atlas (states-10m).
 *
 *   cd /tmp/state-paths && npm install d3-geo topojson-client
 *   curl -fsSL -o /tmp/state-paths/states-10m.json https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json
 *   NODE_PATH=/tmp/state-paths/node_modules node scripts/build-state-paths.mjs
 *
 * Not part of the site build. Re-run only if the outlines need to be regenerated.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { geoAlbersUsa } from "d3-geo";

const FIPS = {
  "01": "al", "02": "ak", "04": "az", "05": "ar", "06": "ca", "08": "co", "09": "ct",
  "10": "de", "12": "fl", "13": "ga", "15": "hi", "16": "id", "17": "il", "18": "in",
  "19": "ia", "20": "ks", "21": "ky", "22": "la", "23": "me", "24": "md", "25": "ma",
  "26": "mi", "27": "mn", "28": "ms", "29": "mo", "30": "mt", "31": "ne", "32": "nv",
  "33": "nh", "34": "nj", "35": "nm", "36": "ny", "37": "nc", "38": "nd", "39": "oh",
  "40": "ok", "41": "or", "42": "pa", "44": "ri", "45": "sc", "46": "sd", "47": "tn",
  "48": "tx", "49": "ut", "50": "vt", "51": "va", "53": "wa", "54": "wv", "55": "wi", "56": "wy",
};

const WIDTH = 960;
const HEIGHT = 600;
const TOLERANCE = 0.85;

function round(n) {
  return Math.round(n * 10) / 10;
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(sum) / 2;
}

function centroid(ring) {
  const last = ring.length - 1;
  const closed = ring.length > 1 && ring[0][0] === ring[last][0] && ring[0][1] === ring[last][1];
  const n = closed ? ring.length - 1 : ring.length;
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i += 1) {
    x += ring[i][0];
    y += ring[i][1];
  }
  return [x / n, y / n];
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function interior(ring) {
  const c = centroid(ring);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of ring) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const steps = 36;
  let best = pointInRing(c[0], c[1], ring) ? c : null;
  let bestClear = best ? 0 : -1;
  if (best) {
    bestClear = 0;
    for (let i = 0; i < ring.length - 1; i += 1) {
      bestClear = Math.max(bestClear, 0);
    }
    bestClear = Infinity;
    for (let i = 0; i < ring.length - 1; i += 1) {
      bestClear = Math.min(bestClear, distToSegment(best[0], best[1], ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]));
    }
  }
  for (let gy = 1; gy < steps; gy += 1) {
    for (let gx = 1; gx < steps; gx += 1) {
      const x = minX + ((maxX - minX) * gx) / steps;
      const y = minY + ((maxY - minY) * gy) / steps;
      if (!pointInRing(x, y, ring)) continue;
      let clear = Infinity;
      for (let i = 0; i < ring.length - 1; i += 1) {
        clear = Math.min(clear, distToSegment(x, y, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]));
      }
      if (clear > bestClear) {
        best = [x, y];
        bestClear = clear;
      }
    }
  }
  return best ?? c;
}

function simplify(points, tolerance) {
  if (points.length <= 4) return points;
  const last = points.length - 1;
  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[last] = true;
  const stack = [[0, last]];
  while (stack.length) {
    const [start, end] = stack.pop();
    let maxDist = 0;
    let index = -1;
    for (let i = start + 1; i < end; i += 1) {
      const dist = distToSegment(points[i][0], points[i][1], points[start][0], points[start][1], points[end][0], points[end][1]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (index !== -1 && maxDist > tolerance) {
      keep[index] = true;
      stack.push([start, index], [index, end]);
    }
  }
  const next = points.filter((_, i) => keep[i]);
  return next.length >= 4 ? next : points;
}

function projectRing(ring, projection) {
  const projected = [];
  for (const pair of ring) {
    const xy = projection(pair);
    if (!xy) continue;
    const point = [round(xy[0]), round(xy[1])];
    const prev = projected[projected.length - 1];
    if (prev && prev[0] === point[0] && prev[1] === point[1]) continue;
    projected.push(point);
  }
  if (projected.length && (projected[0][0] !== projected[projected.length - 1][0] || projected[0][1] !== projected[projected.length - 1][1])) {
    projected.push([...projected[0]]);
  }
  return simplify(projected, TOLERANCE);
}

function polygonsOf(geometry, projection) {
  const raw = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return raw
    .map((polygon) => polygon.map((ring) => projectRing(ring, projection)).filter((ring) => ring.length >= 4))
    .filter((polygon) => polygon.length > 0);
}

function toPath(polygons) {
  return polygons
    .flat()
    .map((ring) => ring.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ") + " Z")
    .join(" ");
}

function boundsOf(polygons) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const p of ring) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]);
        maxY = Math.max(maxY, p[1]);
      }
    }
  }
  return { minX: round(minX), maxX: round(maxX), minY: round(minY), maxY: round(maxY) };
}

const topo = JSON.parse(readFileSync(process.argv[2] || "/tmp/state-paths/states-10m.json", "utf8"));
const collection = feature(topo, topo.objects.states);
const states = {
  type: "FeatureCollection",
  features: collection.features.filter((item) => FIPS[String(item.id).padStart(2, "0")]),
};
const projection = geoAlbersUsa().fitSize([WIDTH, HEIGHT], states);
const rows = [];
for (const item of states.features) {
  const fips = String(item.id).padStart(2, "0");
  const id = FIPS[fips];
  const polygons = polygonsOf(item.geometry, projection);
  const outers = polygons.map((polygon) => polygon[0]).filter(Boolean);
  const largest = outers.reduce((best, ring) => (ringArea(ring) > ringArea(best) ? ring : best), outers[0]);
  const label = interior(largest).map(round);
  rows.push({ id, d: toPath(polygons), label, bounds: boundsOf(polygons), points: polygons.flat(2).length });
}
rows.sort((a, b) => a.id.localeCompare(b.id));
if (rows.length !== 50) throw new Error(`Expected 50 states, got ${rows.length}`);

const body = rows
  .map((row) => {
    const b = row.bounds;
    return `  { id: "${row.id}", d: "${row.d}", label: [${row.label[0]}, ${row.label[1]}], bounds: { minX: ${b.minX}, maxX: ${b.maxX}, minY: ${b.minY}, maxY: ${b.maxY} } },`;
  })
  .join("\n");

const file = `/**
 * State outlines for the study map.
 *
 * Source: U.S. Census Bureau cartographic boundary shapefiles, via the us-atlas
 * project file states-10m.json (https://github.com/topojson/us-atlas, v3.0.1).
 * The Census boundaries are United States government work and are in the public domain.
 * The us-atlas project code is ISC; this file stores only the projected outlines, not that code.
 * Projected with the Albers USA composite so Alaska and Hawaii sit in insets.
 * Simplified slightly so the kid map stays small. Generated by scripts/build-state-paths.mjs.
 * These are our study shapes, not a copied textbook figure.
 */
export type StatePathBounds = { minX: number; maxX: number; minY: number; maxY: number };

export type StatePath = {
  id: string;
  d: string;
  /** A point inside the largest part of the state, safe for a short label. */
  label: readonly [number, number];
  bounds: StatePathBounds;
};

export const STATES_FRAME = { viewBox: "0 0 ${WIDTH} ${HEIGHT}", width: ${WIDTH}, height: ${HEIGHT} };

export const STATE_PATHS: readonly StatePath[] = [
${body}
];
`;

const out = process.argv[3] || new URL("../lib/content/states-paths.ts", import.meta.url);
writeFileSync(out, file);
const chars = file.length;
console.log(`wrote ${rows.length} states, ${chars} chars`);
for (const row of rows) {
  const b = row.bounds;
  console.log(`${row.id} pts=${row.points} box=${(b.maxX - b.minX).toFixed(0)}x${(b.maxY - b.minY).toFixed(0)} label=${row.label.join(",")}`);
}
