// EMBER SCOOP entry program (Node 22, standard library only).
//
// The game is the game/ folder beside this file: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library, no
// network request). This program hands the entry in: it copies game/ and
// screenshots/ to /output and writes /output/dossier.json, the summary the
// judge reads, using the vendored make.fun library in vendor/.
//
// Play it locally with `node serve.ts`. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and the game/ tree limits (file count, total bytes,
// longest path) that keep the handed-in bundle inside /output's entry cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntryIntoOutput();
try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('EMBER SCOOP: game/, screenshots/ and dossier.json written to ' + outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from you, so a local run is where this
  // refusal is read: print the library's own reason and fail the run.
  console.error('main.ts: no dossier.json written: ' + err.message);
  process.exitCode = 1;
}
