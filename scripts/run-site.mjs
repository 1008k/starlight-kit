import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareProductContent } from './product-content.mjs';
import { website } from './website.mjs';

const mode = process.argv[2];
if (mode !== 'build') throw new Error('Expected build');
const input = website(process.env, { preparing: true });
const source = resolve(process.env.KIT_PRODUCT ?? dirname(input.root));
const staged = mkdtempSync(fileURLToPath(new URL('./.staged-', import.meta.url)));
try {
  cpSync(input.root, staged, { recursive: true, verbatimSymlinks: true });
  prepareProductContent(source, staged, input.repository);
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
