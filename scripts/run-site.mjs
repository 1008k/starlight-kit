import { cpSync, mkdtempSync, rmSync, watch, lstatSync, realpathSync } from 'node:fs';
import { dirname, join, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareProductContent } from './product-content.mjs';
import { website } from './website.mjs';

const mode = process.argv[2];
if (!['dev', 'build'].includes(mode)) throw new Error('Expected dev or build');
const input = website(process.env, { preparing: true });
const source = resolve(process.env.KIT_PRODUCT ?? dirname(input.root));
const staged = mkdtempSync(fileURLToPath(new URL('./.staged-', import.meta.url)));
let watcher;
try {
  cpSync(input.root, staged, { recursive: true, verbatimSymlinks: true });
  prepareProductContent(source, staged, input.repository);
  const child = Bun.spawn([process.execPath, '--bun', 'astro', mode, ...process.argv.slice(3)], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, KIT_WEBSITE: staged },
    stdin: 'inherit', stdout: 'inherit', stderr: 'inherit',
  });
  if (mode === 'dev') {
    // Mirror edits to existing content files; Astro handles their normal reload.
    const content = join(input.root, 'content');
    watcher = watch(content, { recursive: true }, (_, filename) => {
      if (!filename) return;
      const original = resolve(content, filename);
      const path = relative(content, original);
      if (!path || path.startsWith('..') || isAbsolute(path)) return;
      const target = join(staged, 'content', path);
      try {
        // Reject symlink traversal without rescanning unrelated inputs.
        if (realpathSync(original) !== join(realpathSync(content), path)) return;
        const stat = lstatSync(original);
        if (!stat.isFile() || !lstatSync(target).isFile()) return;
        cpSync(original, target);
      } catch (error) {
        if (error.code !== 'ENOENT') console.warn('Preview sync failed:', path, error.message);
      }
    });
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  process.exitCode = await child.exited;
} finally {
  watcher?.close();
  rmSync(staged, { recursive: true, force: true });
}
