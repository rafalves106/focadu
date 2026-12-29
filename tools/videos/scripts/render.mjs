// Vídeo final: node scripts/render.mjs wstg-1 wstg-2 ... -> saida/<id>.mp4 (720p). O volume é nivelado para a voz não variar entre sessões.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { renderMedia } from '@remotion/renderer';
import { preparar } from './comum.mjs';
const ids = process.argv.slice(2), p = await preparar(ids);
for (const id of ids) {
  const bruto = `saida/${id}.bruto.mp4`;
  await renderMedia({ ...(await p.abrir(id)), codec: 'h264', outputLocation: bruto, concurrency: 3 });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', bruto, '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `saida/${id}.mp4`]);
  fs.rmSync(bruto);
  console.log(`saida/${id}.mp4 ${(fs.statSync(`saida/${id}.mp4`).size / 1e6).toFixed(1)} MB`);
}
await p.fechar();
