import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK, TRACK_LENGTH, STATIONS, sampleTrack, distanceToStation } from '../track-layout.js';

const SAMPLE_COUNT = 8192;
const samples = Array.from({ length: SAMPLE_COUNT }, (_, i) => sampleTrack(i * TRACK_LENGTH / SAMPLE_COUNT));
// Distance to a solid is 1-Lipschitz: account for a possible minimum halfway
// between samples, rather than assuming a sampled minimum is the exact one.
const samplingAllowance = TRACK_LENGTH / (2 * SAMPLE_COUNT);
const separation = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const close = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);
};

test('the conveyor closes exactly and wraps forward and backward distances', () => {
  const start = sampleTrack(0);
  assert.deepEqual(sampleTrack(TRACK_LENGTH), start);
  assert.deepEqual(sampleTrack(-TRACK_LENGTH), start);
  for (const distance of [0.7, 8, 17.3, TRACK_LENGTH - 0.1]) {
    const point = sampleTrack(distance);
    assert.ok(separation(sampleTrack(distance + TRACK_LENGTH), point) < 1e-12);
    assert.ok(separation(sampleTrack(distance - TRACK_LENGTH), point) < 1e-12);
  }
  const expectedLength = 4 * (TRACK.halfX + TRACK.halfZ - 2 * TRACK.radius) + 2 * Math.PI * TRACK.radius;
  close(TRACK_LENGTH, expectedLength, 1e-12, 'rounded-rectangle perimeter');
});

test('straight-to-corner joins have continuous positions and unit tangents', () => {
  const horizontal = 2 * (TRACK.halfX - TRACK.radius);
  const vertical = 2 * (TRACK.halfZ - TRACK.radius);
  const quarterArc = Math.PI * TRACK.radius / 2;
  const lengths = [horizontal, quarterArc, vertical, quarterArc, horizontal, quarterArc, vertical, quarterArc];
  const epsilon = 1e-7;
  let junction = 0;
  for (const length of lengths) {
    junction += length;
    const before = sampleTrack(junction - epsilon);
    const at = sampleTrack(junction);
    const after = sampleTrack(junction + epsilon);
    assert.ok(separation(before, after) <= 2.001 * epsilon, `position discontinuity at distance ${junction}`);
    assert.ok(Math.hypot(before.tx - after.tx, before.tz - after.tz) < 1e-6, `tangent discontinuity at distance ${junction}`);
    close(Math.hypot(at.tx, at.tz), 1, 1e-12, 'unit tangent');
  }
});

test('equal time steps move the ball at constant speed around corners and the seam', () => {
  const dt = 1 / 120;
  const distancePerFrame = TRACK.speed * dt;
  for (let distance = 0; distance < TRACK_LENGTH + distancePerFrame; distance += distancePerFrame) {
    const measuredSpeed = separation(sampleTrack(distance), sampleTrack(distance + distancePerFrame)) / dt;
    // Chord length is slightly shorter than arc length; this tolerance is below
    // 0.01% and catches spline corner cutting or unequal segment timing.
    close(measuredSpeed, TRACK.speed, TRACK.speed * 0.0001, `speed at distance ${distance}`);
  }
});

test('the complete belt corridor clears every service bay by at least 0.2 units', () => {
  for (const [name, station] of Object.entries(STATIONS)) {
    assert.ok(Number.isFinite(station.lift) && station.lift >= 0, `${name}: vertical explosion lift must be nonnegative`);
    const minimum = Math.min(...samples.map(point => distanceToStation(point, station)));
    const clearance = minimum - TRACK.halfWidth - samplingAllowance;
    assert.ok(clearance >= 0.2, `${name}: conservative belt clearance is ${clearance.toFixed(4)}`);
    // Explode view changes only station height, so this planar clearance also
    // bounds the assembled, partially lifted, and fully lifted configurations.
  }
});

test('the rear plants stay clear of the belt, including their foliage', () => {
  const foliageRadius = 0.4;
  for (const plant of [{ x: -4.8, z: -2.9 }, { x: 4.7, z: -3 }]) {
    const minimum = Math.min(...samples.map(point => separation(point, plant)));
    const clearance = minimum - foliageRadius - TRACK.halfWidth - samplingAllowance;
    assert.ok(clearance >= 0.12, `plant at (${plant.x}, ${plant.z}): clearance ${clearance.toFixed(4)}`);
  }
});

test('the full belt bed is inside the rounded island boundary', () => {
  const island = { halfX: 7.2, halfZ: 5.1, radius: 0.65 };
  for (const point of samples) {
    const qx = Math.abs(point.x) - (island.halfX - island.radius);
    const qz = Math.abs(point.z) - (island.halfZ - island.radius);
    const signedDistance = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - island.radius;
    assert.ok(signedDistance + TRACK.halfWidth + samplingAllowance < 0, `belt exceeds island at (${point.x}, ${point.z})`);
  }
});

test('the ball fits between the side rails and beneath the checkpoint beams', () => {
  for (const key of ['railOffset', 'railRadius', 'sensorUnderside']) {
    assert.ok(Number.isFinite(TRACK[key]), `TRACK.${key} must be exported from the rendered geometry constants`);
  }
  assert.ok(TRACK.railOffset - TRACK.railRadius - TRACK.ballRadius >= 0.05, 'ball needs at least 0.05 lateral rail clearance');
  assert.ok(TRACK.railOffset + TRACK.railRadius < TRACK.halfWidth, 'rails must sit above the bed, not outside it');
  const slatThickness = 0.008;
  const ballCenter = TRACK.top + slatThickness + TRACK.ballRadius;
  const ballTop = ballCenter + TRACK.ballRadius;
  assert.ok(TRACK.sensorUnderside - ballTop >= 0.12, 'ball must clear the sensor beam by at least 0.12');
});
