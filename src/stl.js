export function triangleNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function meshVolume(mesh) {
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

export function validateWatertight(mesh) {
  const edgeCounts = new Map();
  const directed = new Map();
  for (const face of mesh.faces) {
    for (let k = 0; k < 3; k++) {
      const a = face[k];
      const b = face[(k + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) || 0) + 1);
      const dkey = `${a}->${b}`;
      directed.set(dkey, (directed.get(dkey) || 0) + 1);
    }
  }
  const badUndirected = [];
  const badOrientation = [];
  for (const [key, count] of edgeCounts) {
    if (count !== 2) badUndirected.push({ edge: key, count });
    const [a, b] = key.split(',');
    const ab = directed.get(`${a}->${b}`) || 0;
    const ba = directed.get(`${b}->${a}`) || 0;
    if (ab !== 1 || ba !== 1) badOrientation.push({ edge: key, ab, ba });
  }
  return {
    watertight: badUndirected.length === 0,
    manifoldOriented: badUndirected.length === 0 && badOrientation.length === 0,
    edgeCount: edgeCounts.size,
    badUndirected,
    badOrientation
  };
}

export function boundingBox(mesh) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of mesh.vertices) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  }
  return { min, max, size: max.map((v, i) => v - min[i]) };
}

export function encodeBinarySTL(mesh, name = 'miura-ori-lamp-lab') {
  const triangleCount = mesh.faces.length;
  const buffer = Buffer.alloc(84 + triangleCount * 50);
  const header = Buffer.alloc(80, 0x20);
  header.write(String(name).slice(0, 79), 0, 'ascii');
  header.copy(buffer, 0);
  buffer.writeUInt32LE(triangleCount, 80);
  let offset = 84;
  for (const face of mesh.faces) {
    const a = mesh.vertices[face[0]];
    const b = mesh.vertices[face[1]];
    const c = mesh.vertices[face[2]];
    const n = triangleNormal(a, b, c);
    for (const v of [n, a, b, c]) {
      buffer.writeFloatLE(v[0], offset);
      buffer.writeFloatLE(v[1], offset + 4);
      buffer.writeFloatLE(v[2], offset + 8);
      offset += 12;
    }
    buffer.writeUInt16LE(0, offset);
    offset += 2;
  }
  return buffer;
}

export function parseBinarySTL(buffer) {
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer);
  const count = buffer.readUInt32LE(80);
  const expected = 84 + count * 50;
  if (buffer.length !== expected) throw new Error(`invalid binary STL length ${buffer.length}, expected ${expected}`);
  const triangles = [];
  let offset = 84;
  for (let i = 0; i < count; i++) {
    const values = [];
    for (let j = 0; j < 12; j++) {
      values.push(buffer.readFloatLE(offset));
      offset += 4;
    }
    const attribute = buffer.readUInt16LE(offset);
    offset += 2;
    triangles.push({ values, attribute });
  }
  return { count, triangles };
}
