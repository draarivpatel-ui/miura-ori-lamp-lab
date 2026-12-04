import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPleatedShell, createBottomRetainingRing, createTopRetainingRing, createAntiGlareCollar } from '../src/geometry.js';
import { encodeBinarySTL } from '../src/stl.js';
import { exportCreaseSVG } from '../src/svg.js';
import { createMiuraCell } from '../src/miura.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
await mkdir(out, { recursive: true });

const parts = [createPleatedShell(), createBottomRetainingRing(), createTopRetainingRing(), createAntiGlareCollar()];
for (const mesh of parts) {
  await writeFile(join(out, `${mesh.name}.stl`), encodeBinarySTL(mesh, mesh.name));
}
await writeFile(join(out, 'miura-crease-pattern.svg'), exportCreaseSVG(createMiuraCell(), 6, 5), 'utf8');

console.log(`generated ${parts.length} binary STL parts and 1 SVG crease pattern in ${out}`);
