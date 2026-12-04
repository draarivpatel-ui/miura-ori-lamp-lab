import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportCreaseSVG, creasePatternData } from '../src/svg.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('SVG crease export is deterministic byte-for-byte', () => {
  const first = exportCreaseSVG({ a: 28, b: 34, alphaDeg: 63 }, 6, 5);
  const second = exportCreaseSVG({ a: 28, b: 34, alphaDeg: 63 }, 6, 5);
  assert.equal(first, second);
  assert.ok(first.length > 1000);
});

test('SVG crease pattern contains explicit mountain and valley scoring classes', () => {
  const svg = exportCreaseSVG({ alphaDeg: 63 }, 6, 5);
  assert.match(svg, /class="mountain row"/);
  assert.match(svg, /class="valley row"/);
  assert.match(svg, /class="mountain zigzag"/);
  assert.match(svg, /class="valley zigzag"/);
  assert.match(svg, /stroke-dasharray/);
  assert.match(svg, /#d71920/);
  assert.match(svg, /#1756d8/);
});

test('crease pattern dimensions are positive and segment endpoints finite', () => {
  const data = creasePatternData({ alphaDeg: 63 }, 6, 5);
  assert.ok(data.width > 0);
  assert.ok(data.height > 0);
  assert.ok(data.segments.length > 0);
  for (const s of data.segments) {
    assert.ok([...s.a, ...s.b].every(Number.isFinite));
    assert.match(s.type, /^(mountain|valley)$/);
  }
});

test('flat SVG crease segments use the parametric Miura edge lengths', () => {
  const cell = { a: 28, b: 34, alphaDeg: 63 };
  const data = creasePatternData(cell, 6, 5);
  for (const s of data.segments) {
    const length = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const expected = s.family === 'row' ? cell.b : cell.a;
    assert.ok(Math.abs(length - expected) < 1e-9, `${s.family}: ${length} vs ${expected}`);
  }
});

test('offline web studio has no external runtime dependencies or CDN references', async () => {
  const html = await readFile(join(root, 'web', 'index.html'), 'utf8');
  const rootHtml = await readFile(join(root, 'index.html'), 'utf8');
  assert.match(rootHtml, /<base href="web\/">/);
  for (const marker of [
    'property="og:title"',
    'property="og:description"',
    'property="og:url" content="https://aariv.xyz/miura-ori-lamp-lab/"',
    'property="og:image" content="https://aariv.xyz/miura-ori-lamp-lab/docs/og-preview.png"',
    'name="twitter:card" content="summary_large_image"',
    'name="twitter:image" content="https://aariv.xyz/miura-ori-lamp-lab/docs/og-preview.png"'
  ]) assert.ok(rootHtml.includes(marker), marker);
  assert.match(html, /foldCanvas/);
  assert.match(html, /poissonCanvas/);
  assert.match(html, /Export default STL/);
  assert.match(html, /foldCanvas[^\n]*role="img"/);
  assert.match(html, /poissonCanvas[^\n]*role="img"/);
  assert.match(html, /Export SVG crease pattern/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/i);
  assert.doesNotMatch(html, /<link[^>]+href="https?:/i);
  for (const file of ['web/js/miura-core.js', 'web/js/stl-core.js', 'web/js/app.js', 'web/css/style.css']) {
    const text = await readFile(join(root, file), 'utf8');
    assert.doesNotMatch(text, /fetch\s*\(/i);
    assert.doesNotMatch(text, /import\s*\(/i);
    assert.doesNotMatch(text, /cdn\./i);
    assert.ok(text.length > 500);
    if (file.endsWith('app.js')) assert.match(text, /prefers-reduced-motion: reduce/);
  }
});
