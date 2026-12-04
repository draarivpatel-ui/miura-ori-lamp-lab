import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PRINT_LIMITS,
  createPleatedShell,
  createAnnularRing,
  createBottomRetainingRing,
  createTopRetainingRing,
  createAntiGlareCollar,
  estimatePleatedShellNormalWall,
  assemblyLayout
} from '../src/geometry.js';
import { boundingBox, encodeBinarySTL, meshVolume, parseBinarySTL, triangleNormal, validateWatertight } from '../src/stl.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

before(async () => {
  await import('../scripts/generate.js');
});

test('printability constraints satisfy wall, clearance, and 180 mm bed bounds', () => {
  const shade = createPleatedShell();
  assert.ok(shade.nominalWallMm >= PRINT_LIMITS.minWallMm);
  assert.ok(shade.params.clearanceMm >= PRINT_LIMITS.minClearanceMm);
  const wallEstimate = estimatePleatedShellNormalWall();
  assert.ok(wallEstimate.estimatedMinimumNormalWallMm >= PRINT_LIMITS.minWallMm, JSON.stringify(wallEstimate));
  for (const mesh of [shade, createBottomRetainingRing(), createTopRetainingRing(), createAntiGlareCollar()]) {
    const box = boundingBox(mesh);
    assert.ok(box.size[0] <= PRINT_LIMITS.maxBedXmm, `${mesh.name} x=${box.size[0]}`);
    assert.ok(box.size[1] <= PRINT_LIMITS.maxBedYmm, `${mesh.name} y=${box.size[1]}`);
  }
});

test('friction-fit retaining rings overlap the shell and grip near the pleat crests', () => {
  const bottom = createBottomRetainingRing();
  const top = createTopRetainingRing();
  const layout = assemblyLayout();
  const shellOuter = bottom.params.radiusMm + bottom.params.amplitudeMm;
  assert.ok(bottom.params.openingR >= shellOuter + bottom.params.clearanceMm);
  assert.equal(bottom.params.gripR, shellOuter - bottom.params.ringInterferenceMm);
  assert.ok(bottom.params.radialInterferenceMm > 0);
  assert.equal(layout.bottomContactZ[1] - layout.bottomContactZ[0], bottom.params.ringOverlapMm);
  assert.equal(layout.topContactZ[1] - layout.topContactZ[0], bottom.params.ringOverlapMm);
  assert.equal(layout.collarZ, 0);
  assert.notEqual(bottom.name, top.name);
  assert.equal(bottom.faces.length, top.faces.length);
});

test('all printable parts are watertight, oriented manifolds with positive volume', () => {
  for (const mesh of [createPleatedShell(), createBottomRetainingRing(), createTopRetainingRing(), createAntiGlareCollar()]) {
    const topology = validateWatertight(mesh);
    assert.equal(topology.watertight, true, mesh.name);
    assert.equal(topology.manifoldOriented, true, mesh.name);
    assert.ok(meshVolume(mesh) > 0, `${mesh.name} volume`);
    assert.ok(mesh.faces.length > 100);
  }
});

test('binary STL encoder emits byte-exact parseable triangle records', () => {
  const mesh = createAnnularRing();
  const buffer = encodeBinarySTL(mesh, mesh.name);
  assert.equal(buffer.length, 84 + mesh.faces.length * 50);
  assert.equal(buffer.readUInt32LE(80), mesh.faces.length);
  const parsed = parseBinarySTL(buffer);
  assert.equal(parsed.count, mesh.faces.length);
  assert.equal(parsed.triangles.length, mesh.faces.length);
  assert.ok(parsed.triangles.every(t => t.attribute === 0));
  assert.ok(parsed.triangles.every(t => t.values.every(Number.isFinite)));
  for (let i = 0; i < mesh.faces.length; i++) {
    const face = mesh.faces[i];
    const expected = triangleNormal(mesh.vertices[face[0]], mesh.vertices[face[1]], mesh.vertices[face[2]]);
    const stored = parsed.triangles[i].values.slice(0, 3);
    const dot = expected[0] * stored[0] + expected[1] * stored[1] + expected[2] * stored[2];
    assert.ok(dot > 0.999999, `stored normal ${i} does not match winding`);
    assert.ok(Math.hypot(...stored) > 0.999999, `stored normal ${i} is not unit length`);
  }
});

test('invalid numeric geometry inputs are rejected instead of serializing corrupt meshes', () => {
  for (const options of [
    { wallMm: NaN },
    { wallMm: Infinity },
    { clearanceMm: NaN },
    { radiusMm: 0 },
    { radiusMm: -1 },
    { radiusMm: Infinity },
    { heightMm: 0 },
    { heightMm: NaN },
    { rows: 0 },
    { rows: 1.5 },
    { pleatsAround: 0 },
    { pleatsAround: 1.5 },
    { amplitudeMm: NaN },
    { ringInterferenceMm: NaN },
    { ringOverlapMm: 0 }
  ]) {
    assert.throws(() => createPleatedShell(options), undefined, JSON.stringify(options));
  }
  assert.throws(() => createAnnularRing({ clearanceMm: NaN }));
  assert.equal(createPleatedShell().vertices.flat().every(Number.isFinite), true);
});

test('generated on-disk STL artifacts parse and match their declared counts', async () => {
  for (const name of ['miura-pleated-shade.stl', 'bottom-retaining-ring.stl', 'top-retaining-ring.stl', 'anti-glare-led-collar.stl']) {
    const data = await readFile(join(root, 'dist', name));
    const parsed = parseBinarySTL(data);
    assert.ok(parsed.count > 100);
    assert.equal(data.length, 84 + parsed.count * 50);
  }
});

test('OpenSCAD source carries safety and dimensional constraints', async () => {
  const scad = await readFile(join(root, 'openscad', 'miura_lamp.scad'), 'utf8');
  assert.match(scad, /LED-only/i);
  assert.match(scad, /wall >= 2\.0/);
  assert.match(scad, /clearance >= 0\.35/);
  assert.match(scad, /180 mm bed/);
});
