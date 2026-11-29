// Shared geometry for the rendered conveyor and its clearance checks.
// Distances are model units; the path is parameterised by travelled distance.
export const TRACK = Object.freeze({ halfX: 6.35, halfZ: 4.2, radius: 1.25, halfWidth: .34, top: .55, ballRadius: .16, railOffset: .25, railRadius: .028, sensorUnderside: 1.01, speed: 1.65 });
export const STATIONS = Object.freeze({
  torqen: { x: -3.75, z: -.5, labelHeight: 2.5, lift: .55, bounds: [-1.15, 1.22, -.95, .95] },
  tennis: { x: 3.1, z: 1.65, labelHeight: 1.1, lift: .55, bounds: [-1.95, 1.95, -1.45, 1.45] },
  invista: { x: -.5, z: -1.9, labelHeight: 3.75, lift: .7, bounds: [-1.35, 1.35, -.8, .95] },
  systems: { x: 3.45, z: -1.9, labelHeight: 2.3, lift: .9, bounds: [-1.28, 1.28, -.8, 1.08] },
  reliability: { x: -2.8, z: 2.1, labelHeight: 1.85, lift: .5, bounds: [-1.15, 1.15, -.65, .7] },
});

const { halfX: x, halfZ: z, radius: r } = TRACK;
const segments = [];
function line(ax, az, bx, bz) {
  const length = Math.hypot(bx - ax, bz - az);
  segments.push({ length, sample: u => ({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, tx: (bx - ax) / length, tz: (bz - az) / length }) });
}
function arc(cx, cz, from) {
  segments.push({ length: Math.PI * r / 2, sample: u => {
    const a = from - u * Math.PI / 2;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, tx: Math.sin(a), tz: -Math.cos(a) };
  } });
}
line(-x + r, z, x - r, z);
arc(x - r, z - r, Math.PI / 2);
line(x, z - r, x, -z + r);
arc(x - r, -z + r, 0);
line(x - r, -z, -x + r, -z);
arc(-x + r, -z + r, -Math.PI / 2);
line(-x, -z + r, -x, z - r);
arc(-x + r, z - r, -Math.PI);
export const TRACK_LENGTH = segments.reduce((sum, segment) => sum + segment.length, 0);

export function sampleTrack(distance) {
  let d = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  for (const segment of segments) {
    if (d <= segment.length) return segment.sample(d / segment.length);
    d -= segment.length;
  }
  return segments[0].sample(0);
}

export function distanceToStation(point, station) {
  const [left, right, back, front] = station.bounds;
  const dx = Math.max(station.x + left - point.x, 0, point.x - station.x - right);
  const dz = Math.max(station.z + back - point.z, 0, point.z - station.z - front);
  return Math.hypot(dx, dz);
}
