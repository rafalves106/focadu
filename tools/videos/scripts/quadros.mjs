// Conferir o layout sem renderizar: node scripts/quadros.mjs wstg-1 wstg-2 ... -> saida/<id>-quadros.png (o fim de cada cena; precisa de ffmpeg)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { renderStill } from '@remotion/renderer';
import { preparar } from './comum.mjs';
const ids = process.argv.slice(2), p = await preparar(ids);
for (const id of ids) {
  const ctx = await p.abrir(id), dur = JSON.parse(fs.readFileSync(`roteiros/${id}.dur.json`, 'utf8')), rot = JSON.parse(fs.readFileSync(`roteiros/${id}.json`, 'utf8'));
  const pausa = Object.fromEntries((rot.cenas ?? []).map((c) => [c.k, c.pausa ?? 0])), dir = `saida/${id}-q`;
  fs.rmSync(dir, { recursive: true, force: true });
  let ate = 0; const total = ctx.composition.durationInFrames, cenas = Object.entries(dur);
  // Mesma conta de base.tsx (0,3 de início, 0,35 entre frases, 0,7 de folga), para cair no último instante de cada cena.
  const alvos = cenas.map(([k, d]) => (ate += Math.round((0.3 + d.reduce((a, b) => a + b, 0) + 0.35 * (d.length - 1) + 0.7 + (pausa[k] ?? 0)) * 30)) - 4);
  await Promise.all(alvos.map((frame, i) => renderStill({ ...ctx, frame: Math.min(frame, total - 1), output: `${dir}/${String(i).padStart(2, '0')}.png`, scale: 0.5 })));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%02d.png`, '-vf', `tile=3x${Math.ceil(alvos.length / 3)}:padding=6:color=0x444444`, '-frames:v', '1', `saida/${id}-quadros.png`]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${id} ${(total / 30).toFixed(1)} s`);
}
await p.fechar();
