import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runKynSource, compileKynSource, runKynAsWasm } from '../../playground/browser_runtime.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, '..', '..');

test('browser_runtime has zero node: imports', () => {
  const src = fs.readFileSync(path.join(rootDir, 'playground', 'browser_runtime.mjs'), 'utf8');
  assert.equal(/['"]node:/u.test(src), false);
});

test('browser_runtime compiles and executes Vietnamese Kyn source with steps and disassembly', () => {
  const code = `
def cộng(a, b):
    return a + b
print("KQ:", cộng(20, 22))
`;
  const compiled = compileKynSource(code, { optimize: true });
  assert.equal(compiled.ok, true);
  assert.ok(compiled.disassembly.length > 0);
  const res = runKynSource(code, { optimize: true });
  assert.equal(res.ok, true);
  assert.match(res.stdout, /KQ: 42/);
  assert.ok(res.steps > 0);
});

test('browser_runtime runs demo_modern_syntax.kyn cleanly', () => {
  const demo = fs.readFileSync(path.join(rootDir, 'demo_samples', 'demo_modern_syntax.kyn'), 'utf8');
  const res = runKynSource(demo);
  assert.equal(res.ok, true, res.error || '');
  assert.match(res.stdout, /Kyn/);
  assert.match(res.stdout, /Hello, Kyn!/);
});

test('browser_runtime runKynAsWasm compiles and runs Kyn code in WebAssembly', async () => {
  const res = await runKynAsWasm('def nhân(a, b):\n    return a * b\nprint("WASM:", nhân(6, 7))\n');
  assert.equal(res.ok, true, res.error);
  assert.equal(res.stdout, 'WASM:\n42');
  assert.ok(res.wasmBytes > 0);
});

test('browser_runtime supports @wasm offload, stats, and execution trace', async () => {
  const code = `
@wasm
def nhân(a, b):
    return a * b

kết_quả = nhân(100000, 100000)
print("KQ:", kết_quả)
`;
  const res = runKynSource(code, { wasmOffload: true, trace: true, traceLimit: 50 });
  assert.equal(res.ok, true, res.error || '');
  assert.match(res.stdout, /KQ: 10000000000/);
  assert.ok(res.stats && typeof res.stats.steps === 'number');
  assert.ok(typeof res.stats.memoryBytes === 'number');
  assert.ok(res.stats.wasmHits >= 1, `expected wasmHits >= 1, got ${res.stats.wasmHits}`);
  assert.ok(typeof res.stats.wallTimeMs === 'number');
  assert.ok(Array.isArray(res.trace) && res.trace.length > 0);
  assert.ok(res.trace.some((e) => e.wasm === true));
});
