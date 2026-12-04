import { createMiuraCell } from './miura.js';

function fmt(n) {
  return Number(n.toFixed(4)).toString();
}

export function creasePatternData(cellInput = {}, cellsX = 6, cellsY = 5) {
  const cell = cellInput.alpha ? cellInput : createMiuraCell(cellInput);
  const dx = cell.b;
  const dy = cell.a * Math.sin(cell.alpha);
  const skew = cell.a * Math.cos(cell.alpha) * 0.5;
  const rows = [];
  for (let j = 0; j <= cellsY; j++) {
    const offset = (j % 2 ? skew : -skew) + (j % 2 ? dx * 0.5 : 0);
    const row = [];
    for (let i = 0; i <= cellsX; i++) row.push([i * dx + offset, j * dy]);
    rows.push(row);
  }
  const segments = [];
  for (let j = 0; j <= cellsY; j++) {
    for (let i = 0; i < cellsX; i++) {
      segments.push({ a: rows[j][i], b: rows[j][i + 1], type: (i + j) % 2 ? 'valley' : 'mountain', family: 'row' });
    }
  }
  for (let j = 0; j < cellsY; j++) {
    for (let i = 0; i <= cellsX; i++) {
      const ni = Math.max(0, Math.min(cellsX, i + (j % 2 ? -1 : 0)));
      segments.push({ a: rows[j][i], b: rows[j + 1][ni], type: (i + j) % 2 ? 'mountain' : 'valley', family: 'zigzag' });
    }
  }
  return { cell, cellsX, cellsY, rows, segments, width: cellsX * dx + Math.abs(skew) * 2 + dx * 0.5, height: cellsY * dy };
}

export function exportCreaseSVG(cellInput = {}, cellsX = 6, cellsY = 5) {
  const d = creasePatternData(cellInput, cellsX, cellsY);
  const margin = 12;
  const width = d.width + margin * 2;
  const height = d.height + margin * 2;
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}mm" height="${fmt(height)}mm" viewBox="0 0 ${fmt(width)} ${fmt(height)}" data-generator="MiuraOriLampLab">`);
  lines.push('  <title>Miura-ori mountain/valley laser-scoring crease pattern</title>');
  lines.push('  <desc>Red solid: mountain score. Blue dashed: valley score. Dimensions are millimetres.</desc>');
  lines.push(`  <g transform="translate(${fmt(margin)} ${fmt(margin)})" fill="none" stroke-linecap="round">`);
  for (const s of d.segments) {
    const color = s.type === 'mountain' ? '#d71920' : '#1756d8';
    const dash = s.type === 'mountain' ? '' : ' stroke-dasharray="3 1.6"';
    lines.push(`    <line class="${s.type} ${s.family}" x1="${fmt(s.a[0])}" y1="${fmt(s.a[1])}" x2="${fmt(s.b[0])}" y2="${fmt(s.b[1])}" stroke="${color}" stroke-width="0.35"${dash}/>`);
  }
  lines.push('  </g>');
  lines.push('</svg>');
  return lines.join('\n') + '\n';
}
