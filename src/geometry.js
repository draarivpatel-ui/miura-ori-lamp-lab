export const PRINT_LIMITS = Object.freeze({
  minWallMm: 2.0,
  minClearanceMm: 0.35,
  maxBedXmm: 180,
  maxBedYmm: 180
});

export const DEFAULT_LAMP = Object.freeze({
  radiusMm: 42,
  heightMm: 74,
  wallMm: 2.7,
  clearanceMm: 0.4,
  pleatsAround: 12,
  rows: 12,
  rowPhaseShift: 0.1,
  amplitudeMm: 4.0,
  ringHeightMm: 6,
  ringWidthMm: 6,
  ringInterferenceMm: 0.15,
  ringOverlapMm: 4,
  collarHeightMm: 16
});

function finitePositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
}

function lampParams(options = {}) {
  const p = { ...DEFAULT_LAMP, ...options };
  finitePositive(p.radiusMm, 'radiusMm');
  finitePositive(p.heightMm, 'heightMm');
  finitePositive(p.ringHeightMm, 'ringHeightMm');
  finitePositive(p.ringWidthMm, 'ringWidthMm');
  finitePositive(p.collarHeightMm, 'collarHeightMm');
  if (!Number.isFinite(p.wallMm) || p.wallMm < PRINT_LIMITS.minWallMm) throw new Error('structural wall must be at least 2.0 mm');
  if (!Number.isFinite(p.clearanceMm) || p.clearanceMm < PRINT_LIMITS.minClearanceMm) throw new Error('FDM clearance must be at least 0.35 mm');
  if (!Number.isInteger(p.pleatsAround) || p.pleatsAround < 3) throw new Error('pleatsAround must be an integer of at least 3');
  if (!Number.isInteger(p.rows) || p.rows < 1) throw new Error('rows must be a positive integer');
  if (!Number.isFinite(p.rowPhaseShift)) throw new Error('rowPhaseShift must be finite');
  if (!Number.isFinite(p.amplitudeMm) || p.amplitudeMm < 0) throw new Error('amplitudeMm must be a nonnegative finite number');
  if (p.radiusMm - p.amplitudeMm - p.wallMm <= 0) throw new Error('radius, amplitude, and wall produce a nonpositive inner radius');
  if (!Number.isFinite(p.ringInterferenceMm) || p.ringInterferenceMm < 0) throw new Error('ringInterferenceMm must be a nonnegative finite number');
  if (p.ringInterferenceMm >= p.radiusMm + p.amplitudeMm) throw new Error('ringInterferenceMm must be smaller than the shell outer radius');
  if (!Number.isFinite(p.ringOverlapMm) || p.ringOverlapMm <= 0 || p.ringOverlapMm > p.ringHeightMm) {
    throw new Error('ringOverlapMm must be positive and no greater than ringHeightMm');
  }
  return p;
}

function frac(x) {
  return x - Math.floor(x);
}

function centeredTriangleWave(x) {
  const f = frac(x);
  return f < 0.5 ? 4 * f - 1 : 3 - 4 * f;
}

export function pleatRadius(row, col, options = {}) {
  const p = lampParams(options);
  const radialSegments = p.pleatsAround * 2;
  const angleTurns = (col / radialSegments) * p.pleatsAround;
  const phase = angleTurns + row * p.rowPhaseShift;
  return p.radiusMm + p.amplitudeMm * centeredTriangleWave(phase);
}

export function createPleatedShell(options = {}) {
  const p = lampParams(options);
  if (p.wallMm < PRINT_LIMITS.minWallMm) throw new Error('structural wall must be at least 2.0 mm');
  if (p.clearanceMm < PRINT_LIMITS.minClearanceMm) throw new Error('FDM clearance must be at least 0.35 mm');
  const radialSegments = p.pleatsAround * 2;
  const rows = p.rows;
  const vertices = [];
  const faces = [];
  const oi = (r, c) => r * radialSegments + ((c + radialSegments) % radialSegments);
  const ii = (r, c) => (rows + 1) * radialSegments + r * radialSegments + ((c + radialSegments) % radialSegments);

  for (let side = 0; side < 2; side++) {
    for (let r = 0; r <= rows; r++) {
      const z = (p.heightMm * r) / rows;
      for (let c = 0; c < radialSegments; c++) {
        const theta = (2 * Math.PI * c) / radialSegments;
        const outer = pleatRadius(r, c, p);
        const radius = side === 0 ? outer : outer - p.wallMm;
        vertices.push([radius * Math.cos(theta), radius * Math.sin(theta), z]);
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const n = c + 1;
      faces.push([oi(r, c), oi(r, n), oi(r + 1, n)]);
      faces.push([oi(r, c), oi(r + 1, n), oi(r + 1, c)]);
      faces.push([ii(r, c), ii(r + 1, n), ii(r, n)]);
      faces.push([ii(r, c), ii(r + 1, c), ii(r + 1, n)]);
    }
  }

  for (let c = 0; c < radialSegments; c++) {
    const n = c + 1;
    faces.push([ii(rows, c), oi(rows, c), oi(rows, n)]);
    faces.push([ii(rows, c), oi(rows, n), ii(rows, n)]);
    faces.push([ii(0, c), oi(0, n), oi(0, c)]);
    faces.push([ii(0, c), ii(0, n), oi(0, n)]);
  }

  return { name: 'miura-pleated-shade', vertices, faces, params: p, nominalWallMm: p.wallMm };
}

export function estimatePleatedShellNormalWall(options = {}) {
  const p = lampParams(options);
  const radialSegments = p.pleatsAround * 2;
  const dtheta = (2 * Math.PI) / radialSegments;
  const dz = p.heightMm / p.rows;
  let minRatio = Infinity;
  for (let row = 0; row <= p.rows; row++) {
    for (let col = 0; col < radialSegments; col++) {
      const r = pleatRadius(row, col, p);
      const angularSlopes = [
        (pleatRadius(row, col + 1, p) - r) / dtheta,
        (r - pleatRadius(row, col - 1, p)) / dtheta
      ];
      const verticalSlopes = [];
      if (row < p.rows) verticalSlopes.push((pleatRadius(row + 1, col, p) - r) / dz);
      if (row > 0) verticalSlopes.push((r - pleatRadius(row - 1, col, p)) / dz);
      const drdtheta = Math.max(...angularSlopes.map(Math.abs));
      const drdz = verticalSlopes.length ? Math.max(...verticalSlopes.map(Math.abs)) : 0;
      const normalRatio = 1 / Math.sqrt(1 + (drdtheta / r) ** 2 + drdz ** 2);
      minRatio = Math.min(minRatio, normalRatio);
    }
  }
  return {
    nominalRadialWallMm: p.wallMm,
    minimumNormalRatio: minRatio,
    estimatedMinimumNormalWallMm: p.wallMm * minRatio
  };
}

function signedVolume(mesh) {
  let volume = 0;
  for (const f of mesh.faces) {
    const a = mesh.vertices[f[0]];
    const b = mesh.vertices[f[1]];
    const c = mesh.vertices[f[2]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

export function createRevolvedProfile(profile, segments = 56, name = 'revolved-profile') {
  const vertices = [];
  let faces = [];
  const id = (j, c) => j * segments + ((c + segments) % segments);
  for (const [radius, z] of profile) {
    for (let c = 0; c < segments; c++) {
      const t = (2 * Math.PI * c) / segments;
      vertices.push([radius * Math.cos(t), radius * Math.sin(t), z]);
    }
  }
  for (let j = 0; j < profile.length; j++) {
    const nextJ = (j + 1) % profile.length;
    for (let c = 0; c < segments; c++) {
      const n = c + 1;
      faces.push([id(j, c), id(j, n), id(nextJ, n)]);
      faces.push([id(j, c), id(nextJ, n), id(nextJ, c)]);
    }
  }
  const mesh = { name, vertices, faces };
  if (signedVolume(mesh) < 0) {
    faces = faces.map(f => [f[0], f[2], f[1]]);
    mesh.faces = faces;
  }
  return mesh;
}

export function retainingRingProfile(options = {}) {
  const p = lampParams(options);
  const shellOuterR = p.radiusMm + p.amplitudeMm;
  const openingR = shellOuterR + p.clearanceMm;
  const gripR = shellOuterR - p.ringInterferenceMm;
  const outerR = openingR + p.ringWidthMm;
  const h = p.ringHeightMm;
  return {
    openingR,
    gripR,
    outerR,
    points: [
      [openingR, 0],
      [outerR, 0],
      [outerR, h],
      [openingR, h],
      [gripR, h * 0.78],
      [gripR, h * 0.22]
    ]
  };
}

export function assemblyLayout(options = {}) {
  const p = lampParams(options);
  const overlap = p.ringOverlapMm;
  const shellZ = p.ringHeightMm - overlap;
  const shellTopZ = shellZ + p.heightMm;
  const topRingZ = shellTopZ - overlap;
  return Object.freeze({
    bottomRingZ: 0,
    shellZ,
    shellTopZ,
    topRingZ,
    collarZ: 0,
    overlapMm: overlap,
    bottomContactZ: Object.freeze([shellZ, p.ringHeightMm]),
    topContactZ: Object.freeze([topRingZ, shellTopZ]),
    totalHeightMm: topRingZ + p.ringHeightMm
  });
}

export function createAnnularRing(options = {}) {
  const p = lampParams(options);
  const profile = retainingRingProfile(p);
  const mesh = createRevolvedProfile(profile.points, p.pleatsAround * 4, options.name || 'friction-fit-retaining-ring');
  mesh.params = {
    ...p,
    openingR: profile.openingR,
    gripR: profile.gripR,
    outerR: profile.outerR,
    shellOuterR: p.radiusMm + p.amplitudeMm,
    radialInterferenceMm: p.ringInterferenceMm
  };
  mesh.nominalWallMm = p.ringWidthMm;
  return mesh;
}

export function createBottomRetainingRing(options = {}) {
  const mesh = createAnnularRing({ ...options, name: 'bottom-retaining-ring' });
  return mesh;
}

export function createTopRetainingRing(options = {}) {
  const base = createAnnularRing({ ...options, name: 'top-retaining-ring' });
  const h = base.params.ringHeightMm;
  return {
    ...base,
    vertices: base.vertices.map(([x, y, z]) => [x, y, h - z]),
    faces: base.faces.map(f => [f[0], f[2], f[1]])
  };
}

export function createAntiGlareCollar(options = {}) {
  const p = lampParams(options);
  const innerBottom = 18;
  const innerTop = 25;
  const thickness = Math.max(p.wallMm, PRINT_LIMITS.minWallMm);
  const outerBottom = innerBottom + thickness + 2.5;
  const outerTop = innerTop + thickness;
  const height = p.collarHeightMm;
  const segments = 48;
  const vertices = [];
  const faces = [];
  const id = (side, zrow, c) => side * 2 * segments + zrow * segments + ((c + segments) % segments);
  for (let side = 0; side < 2; side++) {
    for (let zrow = 0; zrow < 2; zrow++) {
      const z = zrow * height;
      const radius = side === 0
        ? (zrow === 0 ? outerBottom : outerTop)
        : (zrow === 0 ? innerBottom : innerTop);
      for (let c = 0; c < segments; c++) {
        const t = (2 * Math.PI * c) / segments;
        vertices.push([radius * Math.cos(t), radius * Math.sin(t), z]);
      }
    }
  }
  for (let c = 0; c < segments; c++) {
    const n = c + 1;
    faces.push([id(0, 0, c), id(0, 0, n), id(0, 1, n)]);
    faces.push([id(0, 0, c), id(0, 1, n), id(0, 1, c)]);
    faces.push([id(1, 0, c), id(1, 1, n), id(1, 0, n)]);
    faces.push([id(1, 0, c), id(1, 1, c), id(1, 1, n)]);
    faces.push([id(1, 1, c), id(0, 1, c), id(0, 1, n)]);
    faces.push([id(1, 1, c), id(0, 1, n), id(1, 1, n)]);
    faces.push([id(1, 0, c), id(0, 0, n), id(0, 0, c)]);
    faces.push([id(1, 0, c), id(1, 0, n), id(0, 0, n)]);
  }
  return { name: 'anti-glare-led-collar', vertices, faces, params: { ...p, innerBottom, innerTop, outerBottom, outerTop }, nominalWallMm: thickness };
}
