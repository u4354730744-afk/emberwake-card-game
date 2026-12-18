import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The browser game needs no compilation. This entrypoint packages its exact files.
const source = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function copyReadableTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true, mode: 0o755 });
  for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const original = join(from, entry.name);
    const destination = join(to, entry.name);
    if (entry.isDirectory()) copyReadableTree(original, destination);
    else if (entry.isFile()) writeFileSync(destination, readFileSync(original), { mode: 0o644 });
    else throw new Error(`Only regular files belong in the game: ${entry.name}`);
  }
}

copyReadableTree(join(source, 'game'), join(output, 'game'));
copyReadableTree(join(source, 'screenshots'), join(output, 'screenshots'));
const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(output, 'dossier.json'), dossier, { mode: 0o644 });
console.log('EMBERWAKE: static game, original browser screenshots, and verified dossier packaged.');
