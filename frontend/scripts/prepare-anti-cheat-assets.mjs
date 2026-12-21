import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.argv.includes('--dist');
const verifyOnly = dist || process.argv.includes('--verify');
const root = path.join(frontend, dist ? 'dist' : 'public');
const manifest = JSON.parse(await readFile(new URL('./anti-cheat-models.manifest.json', import.meta.url), 'utf8'));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

for (const model of manifest) {
  const file = path.resolve(root, model.path);
  if (!file.startsWith(root + path.sep)) throw new Error('Model path escapes the asset directory');
  const bytes = await readFile(file);
  if (bytes.length !== model.bytes || digest(bytes) !== model.sha256) {
    throw new Error(`Face model checksum mismatch: ${model.path}`);
  }
  if (model.path.endsWith('.json')) {
    const graph = JSON.parse(bytes.toString('utf8'));
    for (const group of graph.weightsManifest ?? []) {
      for (const weight of group.paths) {
        const referenced = path.posix.join(path.posix.dirname(model.path), weight);
        if (!manifest.some((entry) => entry.path === referenced)) {
          throw new Error(`Unverified model weights referenced by ${model.path}: ${weight}`);
        }
      }
    }
  }
}

const packageRoot = path.join(frontend, 'node_modules', '@mediapipe', 'tasks-vision');
const runtimeSource = path.join(packageRoot, 'wasm');
const runtimeTarget = path.join(root, 'mediapipe', 'wasm');
const runtimeFiles = (await readdir(runtimeSource)).filter((name) => /\.(?:js|wasm)$/.test(name)).sort();
if (!runtimeFiles.some((name) => name.endsWith('.js')) || !runtimeFiles.some((name) => name.endsWith('.wasm'))) {
  throw new Error('Installed MediaPipe package is missing its JS/WASM runtime');
}
if (!verifyOnly) await mkdir(runtimeTarget, { recursive: true });
for (const name of runtimeFiles) {
  const source = path.join(runtimeSource, name);
  const destination = path.join(runtimeTarget, name);
  if (!verifyOnly) await copyFile(source, destination);
  const [installed, shipped] = await Promise.all([readFile(source), readFile(destination)]);
  if (digest(installed) !== digest(shipped)) throw new Error(`MediaPipe runtime mismatch: ${name}`);
  if (name.endsWith('.wasm') && !WebAssembly.validate(shipped)) throw new Error(`Invalid WASM module: ${name}`);
}
const { version } = JSON.parse(await readFile(path.join(packageRoot, 'package.json'), 'utf8'));
process.stdout.write(`Verified ${manifest.length} source face models and ${runtimeFiles.length} MediaPipe ${version} runtime assets in ${dist ? 'dist' : 'public'}.\n`);
