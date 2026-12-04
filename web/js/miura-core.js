/* Offline Miura-ori kinematics core. Exposes window.MiuraCore. */
(function () {
  'use strict';
  const d2r = deg => deg * Math.PI / 180;

  function kinematics(a, b, alphaDeg, thetaDeg) {
    const alpha = d2r(alphaDeg);
    const theta = d2r(thetaDeg);
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const r = Math.sqrt(1 - st * st * sa * sa);
    const H = a * st * sa;
    const L = a * r;
    const S = b * ct * sa / r;
    const V = b * ca / r;
    return {
      thetaDeg, alphaDeg, r, H, L, S, V,
      unitCellX: 2 * L,
      unitCellY: 2 * S,
      ratioX: L / a,
      ratioY: S / (b * sa),
      nu: -ct * ct * Math.tan(alpha) ** 2
    };
  }

  function rigidSheet(a, b, alphaDeg, thetaDeg, cols, rows) {
    const k = kinematics(a, b, alphaDeg, thetaDeg);
    const vertices = [];
    const quads = [];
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
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      quads.push([index(i, j), index(i + 1, j), index(i + 1, j + 1), index(i, j + 1)]);
    }
    return { vertices, quads, cols, rows, kinematics: k };
  }

  function verifyKawasaki(alphaDeg) {
    const angles = [alphaDeg, 180 - alphaDeg, 180 - alphaDeg, alphaDeg];
    const even = angles[0] + angles[2];
    const odd = angles[1] + angles[3];
    return { angles, even, odd, flatFoldable: Math.abs(even - 180) < 1e-9 && Math.abs(odd - 180) < 1e-9 };
  }

  function creaseSvg(a, b, alphaDeg, cellsX, cellsY) {
    const alpha = d2r(alphaDeg);
    const stepX = b * Math.sin(alpha);
    const offsetY = b * Math.cos(alpha);
    const stepY = a;
    const fmt = n => Number(n.toFixed(4)).toString();
    const point = (i, j) => [i * stepX, j * stepY + (i % 2) * offsetY];
    const segments = [];
    for (let j = 0; j <= cellsY; j++) for (let i = 0; i < cellsX; i++) {
      segments.push({ p: point(i, j), q: point(i + 1, j), type: (i + j) % 2 ? 'valley' : 'mountain' });
    }
    for (let j = 0; j < cellsY; j++) for (let i = 0; i <= cellsX; i++) {
      segments.push({ p: point(i, j), q: point(i, j + 1), type: (i + j) % 2 ? 'mountain' : 'valley' });
    }
    const width = cellsX * stepX + 24;
    const height = cellsY * stepY + Math.abs(offsetY) + 24;
    const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
      `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}mm" height="${fmt(height)}mm" viewBox="0 0 ${fmt(width)} ${fmt(height)}">`,
      '<title>Miura-ori mountain/valley laser-scoring crease pattern</title>',
      '<g transform="translate(12 12)" fill="none" stroke-linecap="round">'];
    for (const s of segments) {
      const color = s.type === 'mountain' ? '#d71920' : '#1756d8';
      const dash = s.type === 'mountain' ? '' : ' stroke-dasharray="3 1.6"';
      lines.push(`<line class="${s.type}" x1="${fmt(s.p[0])}" y1="${fmt(s.p[1])}" x2="${fmt(s.q[0])}" y2="${fmt(s.q[1])}" stroke="${color}" stroke-width="0.35"${dash}/>`);
    }
    lines.push('</g>', '</svg>');
    return lines.join('\n') + '\n';
  }

  window.MiuraCore = { kinematics, rigidSheet, verifyKawasaki, creaseSvg };
}());
