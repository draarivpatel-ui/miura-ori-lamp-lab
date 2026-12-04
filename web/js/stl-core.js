/* Offline binary STL writer and pleated shade geometry. Exposes window.MiuraSTL. */
(function () {
  'use strict';

  function triWave(x) {
    const f = x - Math.floor(x);
    return f < 0.5 ? 4 * f - 1 : 3 - 4 * f;
  }

  function pleatedShell(opts) {
    const radius = opts.radius || 42;
    const height = opts.height || 74;
    const wall = Math.max(2.0, opts.wall || 2.7);
    const pleats = opts.pleats || 12;
    const rows = opts.rows || 12;
    const amplitude = opts.amplitude || 4.0;
    const seg = pleats * 2;
    const vertices = [];
    const faces = [];
    const oi = (r, c) => r * seg + ((c + seg) % seg);
    const ii = (r, c) => (rows + 1) * seg + r * seg + ((c + seg) % seg);
    for (let side = 0; side < 2; side++) {
      for (let r = 0; r <= rows; r++) {
        const z = height * r / rows;
        for (let c = 0; c < seg; c++) {
          const t = 2 * Math.PI * c / seg;
          const outer = radius + amplitude * triWave(c / 2 + r * 0.1);
          const rr = side === 0 ? outer : outer - wall;
          vertices.push([rr * Math.cos(t), rr * Math.sin(t), z]);
        }
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < seg; c++) {
      const n = c + 1;
      faces.push([oi(r,c), oi(r,n), oi(r+1,n)], [oi(r,c), oi(r+1,n), oi(r+1,c)]);
      faces.push([ii(r,c), ii(r+1,n), ii(r,n)], [ii(r,c), ii(r+1,c), ii(r+1,n)]);
    }
    for (let c = 0; c < seg; c++) {
      const n = c + 1;
      faces.push([ii(rows,c), oi(rows,c), oi(rows,n)], [ii(rows,c), oi(rows,n), ii(rows,n)]);
      faces.push([ii(0,c), oi(0,n), oi(0,c)], [ii(0,c), ii(0,n), oi(0,n)]);
    }
    return { vertices, faces };
  }

  function normal(a, b, c) {
    const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
    const v = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0]/l, n[1]/l, n[2]/l];
  }

  function encodeBinary(mesh, name) {
    const bytes = new ArrayBuffer(84 + mesh.faces.length * 50);
    const view = new DataView(bytes);
    const header = new Uint8Array(bytes, 0, 80);
    for (let i = 0; i < 80; i++) header[i] = 0x20;
    const label = new TextEncoder().encode(String(name || 'miura-ori-shade').slice(0, 79));
    header.set(label, 0);
    view.setUint32(80, mesh.faces.length, true);
    let o = 84;
    for (const f of mesh.faces) {
      const a = mesh.vertices[f[0]], b = mesh.vertices[f[1]], c = mesh.vertices[f[2]];
      const n = normal(a, b, c);
      for (const v of [n, a, b, c]) {
        view.setFloat32(o, v[0], true); view.setFloat32(o+4, v[1], true); view.setFloat32(o+8, v[2], true);
        o += 12;
      }
      view.setUint16(o, 0, true); o += 2;
    }
    return new Blob([bytes], { type: 'model/stl' });
  }

  window.MiuraSTL = { pleatedShell, encodeBinary };
}());
