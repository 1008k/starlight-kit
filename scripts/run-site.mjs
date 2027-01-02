import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareProductContent } from './product-content.mjs';
import { website } from './website.mjs';

const mode = process.argv[2];
if (!['dev', 'build'].includes(mode)) throw new Error('Expected dev or build');
const input = website();
const source = resolve(process.env.KIT_PRODUCT ?? dirname(input.root));
const staged = mkdtempSync(join(tmpdir(), 'starlight-kit-'));
try {
  cpSync(input.root, staged, { recursive: true, verbatimSymlinks: true });
  prepareProductContent(source, staged, input.repository ?? 'example/product');
  const child = Bun.spawn([process.execPath, '--bun', 'astro', mode, ...process.argv.slice(3)], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, KIT_WEBSITE: staged },
    stdin: 'inherit', stdout: 'inherit', stderr: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  process.exitCode = await child.exited;
} finally {
  rmSync(staged, { recursive: true, force: true });
}
