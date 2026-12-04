import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gitDir = path.join(root, '.git');

function sha1(data) {
  return crypto.createHash('sha1').update(data).digest();
}

function hex(data) {
  return data.toString('hex');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeObject(type, content) {
  const body = Buffer.isBuffer(content) ? content : Buffer.from(content);
  const store = Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]);
  const id = sha1(store);
  const idHex = hex(id);
  const dir = path.join(gitDir, 'objects', idHex.slice(0, 2));
  const file = path.join(dir, idHex.slice(2));
  if (!fs.existsSync(file)) {
    ensureDir(dir);
    fs.writeFileSync(file, zlib.deflateSync(store, { level: 9 }));
  }
  return id;
}

function isIgnored(name) {
  return name === '.git' || name === 'node_modules';
}

function buildTree(dir) {
  const entries = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (isIgnored(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const id = buildTree(full);
      entries.push({ mode: '40000', name: ent.name, id, tree: true });
    } else if (ent.isFile()) {
      const id = writeObject('blob', fs.readFileSync(full));
      entries.push({ mode: '100644', name: ent.name, id, tree: false });
    }
  }
  entries.sort((a, b) => Buffer.compare(
    Buffer.from(a.name + (a.tree ? '/' : '')),
    Buffer.from(b.name + (b.tree ? '/' : ''))
  ));
  const parts = [];
  for (const ent of entries) {
    parts.push(Buffer.from(`${ent.mode} ${ent.name}\0`), ent.id);
  }
  return writeObject('tree', Buffer.concat(parts));
}

function listFiles(dir, prefix = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (isIgnored(ent.name)) continue;
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listFiles(full, rel));
    else if (ent.isFile()) out.push({ rel, full });
  }
  out.sort((a, b) => a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0);
  return out;
}

function writeIndex(files) {
  const fixedSize = 62;
  const entryBuffers = [];
  for (const file of files) {
    const st = fs.statSync(file.full);
    const content = fs.readFileSync(file.full);
    const blobId = sha1(Buffer.concat([Buffer.from(`blob ${content.length}\0`), content]));
    const name = Buffer.from(file.rel.replaceAll(path.sep, '/'), 'utf8');
    const unpadded = fixedSize + name.length;
    const paddedLength = (Math.floor(unpadded / 8) + 1) * 8;
    const buf = Buffer.alloc(paddedLength);
    let o = 0;
    const ctimeSec = Math.floor(st.ctimeMs / 1000);
    const ctimeNs = Math.floor((st.ctimeMs % 1000) * 1e6);
    const mtimeSec = Math.floor(st.mtimeMs / 1000);
    const mtimeNs = Math.floor((st.mtimeMs % 1000) * 1e6);
    for (const value of [ctimeSec, ctimeNs, mtimeSec, mtimeNs, st.dev || 0, st.ino || 0, 0o100644, 0, 0, st.size]) {
      buf.writeUInt32BE(value >>> 0, o);
      o += 4;
    }
    blobId.copy(buf, o);
    o += 20;
    buf.writeUInt16BE(Math.min(name.length, 0xffff), o);
    o += 2;
    name.copy(buf, o);
    entryBuffers.push(buf);
  }
  const header = Buffer.alloc(12);
  header.write('DIRC', 0, 'ascii');
  header.writeUInt32BE(2, 4);
  header.writeUInt32BE(files.length, 8);
  const payload = Buffer.concat([header, ...entryBuffers]);
  const digest = sha1(payload);
  fs.writeFileSync(path.join(gitDir, 'index'), Buffer.concat([payload, digest]));
}

ensureDir(path.join(gitDir, 'objects'));
ensureDir(path.join(gitDir, 'refs', 'heads'));
if (!fs.existsSync(path.join(gitDir, 'HEAD'))) fs.writeFileSync(path.join(gitDir, 'HEAD'), 'ref: refs/heads/main\n');
if (!fs.existsSync(path.join(gitDir, 'config'))) {
  fs.writeFileSync(path.join(gitDir, 'config'), '[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n\tlogallrefupdates = true\n');
}
if (!fs.existsSync(path.join(gitDir, 'description'))) fs.writeFileSync(path.join(gitDir, 'description'), 'MiuraOriLampLab local repository\n');

const files = listFiles(root);
const treeId = buildTree(root);
const headPath = path.join(gitDir, 'refs', 'heads', 'main');
let parentLine = '';
if (fs.existsSync(headPath)) {
  const parent = fs.readFileSync(headPath, 'utf8').trim();
  if (/^[0-9a-f]{40}$/.test(parent)) parentLine = `parent ${parent}\n`;
}
const now = Math.floor(Date.now() / 1000);
const identity = `Devin <158243242+devin-ai-integration[bot]@users.noreply.github.com> ${now} +0000`;
const message = process.argv.slice(2).join(' ') || 'Add MiuraOriLampLab parametric origami diffuser';
const commit = Buffer.from(`tree ${hex(treeId)}\n${parentLine}author ${identity}\ncommitter ${identity}\n\n${message}\n\nGenerated with [Devin](https://devin.ai)\n\nCo-Authored-By: Devin <158243242+devin-ai-integration[bot]@users.noreply.github.com>\n`);
const commitId = writeObject('commit', commit);
fs.writeFileSync(headPath, `${hex(commitId)}\n`);
writeIndex(files);
console.log(hex(commitId));
