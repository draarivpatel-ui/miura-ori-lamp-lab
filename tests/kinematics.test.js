import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMiuraCell,
  verifyKawasaki,
  miuraKinematics,
  verifyFacetIsometry,
  numericPoissonRatio,
  sampleKinematics,
  verifyRigidSheet
} from '../src/miura.js';

test('Kawasaki flat-foldability holds exactly for the Miura degree-4 vertex', () => {
  const cell = createMiuraCell({ alphaDeg: 63 });
  const result = verifyKawasaki(cell);
  assert.equal(result.flatFoldable, true);
  assert.deepEqual(result.alternatingSumsDeg, [180, 180]);
  assert.equal(result.maxErrorDeg, 0);
});

test('single-DOF expansion ratios contract monotonically from the flat state', () => {
  const samples = sampleKinematics({ alphaDeg: 63 }, 31);
  assert.equal(samples[0].expansionRatioX, 1);
  assert.ok(Math.abs(samples[0].expansionRatioY - 1) < 1e-12);
  for (let i = 1; i < samples.length; i++) {
    assert.ok(samples[i].expansionRatioX <= samples[i - 1].expansionRatioX + 1e-12);
    assert.ok(samples[i].expansionRatioY <= samples[i - 1].expansionRatioY + 1e-12);
  }
});

test('in-plane Poisson ratio is negative through the folding interval', () => {
  for (const theta of [1, 5, 15, 30, 45, 60, 75, 89]) {
    const k = miuraKinematics({ alphaDeg: 63 }, theta);
    assert.ok(k.poissonRatio < 0, `theta=${theta}`);
  }
});

test('analytic Poisson ratio agrees with centered finite differences', () => {
  for (const theta of [15, 30, 55, 80]) {
    const analytic = miuraKinematics({ alphaDeg: 63 }, theta).poissonRatio;
    const numeric = numericPoissonRatio({ alphaDeg: 63 }, theta);
    assert.ok(Math.abs(analytic - numeric) < 2e-5, `${analytic} vs ${numeric}`);
  }
});

test('rigid parallelogram face side lengths and included angle are invariant', () => {
  const cell = createMiuraCell({ a: 28, b: 34, alphaDeg: 63 });
  for (const theta of [0, 7, 22, 45, 70, 90]) {
    const iso = verifyFacetIsometry(cell, theta);
    assert.equal(iso.rigid, true);
    assert.ok(iso.lengthError < 1e-10);
    assert.ok(iso.angleErrorDeg < 1e-9);
  }
});

test('periodic rigid-sheet vertices preserve crease lengths and facet planarity', () => {
  for (const theta of [0, 20, 45, 89]) {
    const result = verifyRigidSheet({ a: 28, b: 34, alphaDeg: 63 }, theta, 6, 5);
    assert.equal(result.rigid, true);
    assert.ok(result.maxAcrossError < 1e-9);
    assert.ok(result.maxAlongError < 1e-9);
    assert.ok(result.maxPlanarityError < 1e-9);
    assert.equal(result.sheet.quads.length, 30);
  }
});

test('invalid parameters are rejected', () => {
  assert.throws(() => createMiuraCell({ a: 0 }), /positive finite/);
  assert.throws(() => createMiuraCell({ a: Infinity }), /positive finite/);
  assert.throws(() => createMiuraCell({ alphaDeg: 90 }), /alpha/);
  assert.throws(() => createMiuraCell({ alphaDeg: NaN }), /alpha/);
  assert.throws(() => miuraKinematics({}, 91), /theta/);
});
