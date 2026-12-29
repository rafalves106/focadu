// Escreve roteiros/<id>.json a partir de lotes/*.mjs (mesmos dados, mais fáceis de escrever à mão): node scripts/lote.mjs lotes/01.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
for (const [id, r] of Object.entries((await import(pathToFileURL(process.argv[2]))).default)) { fs.writeFileSync(`roteiros/${id}.json`, JSON.stringify(r, null, 1) + '\n'); console.log(id); }
