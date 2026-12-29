// Vídeo final: node scripts/render.mjs wstg-43 -> saida/<id>.mp4 (720p). O volume é nivelado para a voz não variar entre sessões.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { renderMedia } from '@remotion/renderer';
import { abrir } from './comum.mjs';
const id = process.argv[2];
const { puppeteerInstance, ...ctx } = await abrir(id);
const bruto = `saida/${id}.bruto.mp4`;
await renderMedia({ ...ctx, puppeteerInstance, codec: 'h264', outputLocation: bruto, concurrency: 3 });
await puppeteerInstance.close({ silent: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', bruto, '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `saida/${id}.mp4`]);
fs.rmSync(bruto);
console.log(`saida/${id}.mp4 ${(fs.statSync(`saida/${id}.mp4`).size / 1e6).toFixed(1)} MB`);
