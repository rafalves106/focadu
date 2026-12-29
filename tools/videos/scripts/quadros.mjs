// Quadros para conferir o layout sem renderizar o vídeo: node scripts/quadros.mjs wstg-43 [quantos] -> saida/<id>-quadros.png (precisa de ffmpeg)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { renderStill } from '@remotion/renderer';
import { abrir } from './comum.mjs';
const [id, quantos = '24'] = process.argv.slice(2);
const n = Number(quantos), dir = `saida/${id}-q`;
fs.rmSync(dir, { recursive: true, force: true });
const { puppeteerInstance, ...ctx } = await abrir(id);
const total = ctx.composition.durationInFrames;
for (let i = 0; i < n; i++)
  await renderStill({ ...ctx, puppeteerInstance, frame: Math.floor(((i + 0.8) * total) / n), output: `${dir}/${String(i).padStart(2, '0')}.png`, scale: 0.5 });
await puppeteerInstance.close({ silent: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%02d.png`, '-vf', `tile=4x${Math.ceil(n / 4)}`, '-frames:v', '1', `saida/${id}-quadros.png`]);
console.log(`${(total / 30).toFixed(1)} s -> saida/${id}-quadros.png`);
