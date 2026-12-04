export const DEFAULT_MIURA = Object.freeze({ a: 28, b: 34, alphaDeg: 63 });

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function createMiuraCell(options = {}) {
  const p = { ...DEFAULT_MIURA, ...options };
  if (!(p.a > 0) || !(p.b > 0)) throw new Error('Miura edge lengths a and b must be positive');
  if (!(p.alphaDeg > 0 && p.alphaDeg < 90)) throw new Error('Miura sector angle alpha must be in (0, 90) degrees');
  return Object.freeze({ a: p.a, b: p.b, alphaDeg: p.alphaDeg, alpha: degToRad(p.alphaDeg) });
}

export function sectorAngles(cell = createMiuraCell()) {
  const alpha = cell.alphaDeg;
  return [alpha, 180 - alpha, 180 - alpha, alpha];
}

export function verifyKawasaki(cell = createMiuraCell(), toleranceDeg = 1e-9) {
  const angles = sectorAngles(cell);
  const even = angles[0] + angles[2];
  const odd = angles[1] + angles[3];
  return {
    anglesDeg: angles,
    alternatingSumsDeg: [even, odd],
    flatFoldable: Math.abs(even - 180) <= toleranceDeg && Math.abs(odd - 180) <= toleranceDeg,
    maxErrorDeg: Math.max(Math.abs(even - 180), Math.abs(odd - 180))
  };
}

export function assertValidFoldAngle(thetaDeg) {
  if (!(thetaDeg >= 0 && thetaDeg <= 90)) throw new Error('fold angle theta must be within [0, 90] degrees');
}

export function miuraKinematics(cellInput = {}, thetaDeg = 0) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  assertValidFoldAngle(thetaDeg);
  const theta = degToRad(thetaDeg);
  const sa = Math.sin(cell.alpha);
  const ca = Math.cos(cell.alpha);
  const st = Math.sin(theta);
  const ct = Math.cos(theta);
  const r = Math.sqrt(1 - st * st * sa * sa);
  const H = cell.a * st * sa;
  const L = cell.a * r;
  const S = (cell.b * ct * sa) / r;
  const V = (cell.b * ca) / r;
  const flatL = cell.a;
  const flatS = cell.b * sa;
  return {
    thetaDeg,
    theta,
    r,
    H,
    L,
    S,
    V,
    unitCellX: 2 * L,
    unitCellY: 2 * S,
    expansionRatioX: L / flatL,
    expansionRatioY: S / flatS,
    poissonRatio: -(ct * ct) * Math.tan(cell.alpha) ** 2
  };
}

export function unitCellFacet(cellInput = {}, thetaDeg = 0) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const k = miuraKinematics(cell, thetaDeg);
  const p = [0, k.L, k.H];
  const q = [k.S, k.V, 0];
  const vertices = [
    [0, 0, 0],
    q,
    [q[0] + p[0], q[1] + p[1], q[2] + p[2]],
    p
  ];
  return { cell, thetaDeg, kinematics: k, edgeP: p, edgeQ: q, vertices };
}

function norm(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

function dot(u, v) {
  return u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
}

export function verifyFacetIsometry(cellInput = {}, thetaDeg = 0, tolerance = 1e-9) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const facet = unitCellFacet(cell, thetaDeg);
  const lp = norm(facet.edgeP);
  const lq = norm(facet.edgeQ);
  const includedAngle = Math.acos(dot(facet.edgeP, facet.edgeQ) / (lp * lq));
  return {
    lengthP: lp,
    lengthQ: lq,
    angleDeg: radToDeg(includedAngle),
    lengthError: Math.max(Math.abs(lp - cell.a), Math.abs(lq - cell.b)),
    angleErrorDeg: Math.abs(radToDeg(includedAngle) - cell.alphaDeg),
    rigid: Math.max(Math.abs(lp - cell.a), Math.abs(lq - cell.b)) <= tolerance &&
      Math.abs(radToDeg(includedAngle) - cell.alphaDeg) <= tolerance * 180 / Math.PI
  };
}

export function numericPoissonRatio(cellInput = {}, thetaDeg = 30, stepDeg = 1e-4) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const lo = Math.max(stepDeg, thetaDeg - stepDeg);
  const hi = Math.min(90 - stepDeg, thetaDeg + stepDeg);
  if (lo === thetaDeg || hi === thetaDeg) throw new Error('numeric derivative requires theta inside the open interval');
  const km = miuraKinematics(cell, lo);
  const kp = miuraKinematics(cell, hi);
  const h = degToRad(hi - lo);
  const dLoverL = (kp.L - km.L) / miuraKinematics(cell, thetaDeg).L / h;
  const dSoverS = (kp.S - km.S) / miuraKinematics(cell, thetaDeg).S / h;
  return -dLoverL / dSoverS;
}

export function sampleKinematics(cellInput = {}, count = 46) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const n = Math.max(2, Math.floor(count));
  return Array.from({ length: n }, (_, i) => miuraKinematics(cell, (i / (n - 1)) * 90));
}

export function rigidSheetVertices(cellInput = {}, thetaDeg = 20, cols = 5, rows = 4) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const k = miuraKinematics(cell, thetaDeg);
  const vertices = [];
  const index = (i, j) => j * (cols + 1) + i;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      vertices.push([
        i * k.S,
        j * k.L + (i % 2) * k.V,
        (j % 2) * k.H
      ]);
    }
  }
  const quads = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      quads.push([index(i, j), index(i + 1, j), index(i + 1, j + 1), index(i, j + 1)]);
    }
  }
  return { vertices, quads, cols, rows, kinematics: k };
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

export function verifyRigidSheet(cellInput = {}, thetaDeg = 20, cols = 5, rows = 4, tolerance = 1e-9) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const sheet = rigidSheetVertices(cell, thetaDeg, cols, rows);
  let maxAcrossError = 0;
  let maxAlongError = 0;
  let maxPlanarityError = 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p0 = sheet.vertices[j * (cols + 1) + i];
      const p1 = sheet.vertices[j * (cols + 1) + i + 1];
      maxAcrossError = Math.max(maxAcrossError, Math.abs(norm(sub3(p1, p0)) - cell.b));
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p0 = sheet.vertices[j * (cols + 1) + i];
      const p1 = sheet.vertices[(j + 1) * (cols + 1) + i];
      maxAlongError = Math.max(maxAlongError, Math.abs(norm(sub3(p1, p0)) - cell.a));
    }
  }
  for (const q of sheet.quads) {
    const a0 = sheet.vertices[q[0]];
    const u = sub3(sheet.vertices[q[1]], a0);
    const v = sub3(sheet.vertices[q[2]], a0);
    const w = sub3(sheet.vertices[q[3]], a0);
    const characteristicVolume = cell.a * cell.b * Math.max(1, sheet.kinematics.H);
    maxPlanarityError = Math.max(maxPlanarityError, Math.abs(dot(cross3(u, v), w)) / characteristicVolume);
  }
  return {
    sheet,
    maxAcrossError,
    maxAlongError,
    maxPlanarityError,
    rigid: maxAcrossError <= tolerance && maxAlongError <= tolerance && maxPlanarityError <= tolerance
  };
}
