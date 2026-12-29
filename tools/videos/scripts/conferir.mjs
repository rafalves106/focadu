// Confere roteiros antes de narrar: node scripts/conferir.mjs wstg-1 ... (precisa do repo secret ao lado, como o linter do dia)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const secret = ['../../secret', '../../../secret'].map((p) => path.resolve(p)).find((p) => fs.existsSync(p));
const { lerGlossario } = await import(pathToFileURL(`${secret}/processo/scripts/linter-dia/src/glossario.js`));
const icones = fs.readFileSync('src/icones.tsx', 'utf8');
let erros = 0;
for (const id of process.argv.slice(2)) {
  const [, curso, n] = id.match(/^(.+)-(\d+)[a-z]?$/), r = JSON.parse(fs.readFileSync(`roteiros/${id}.json`, 'utf8')), e = [];
  const glo = lerGlossario(fs.readFileSync(`${secret}/processo/cursos/${curso}/glossario.md`, 'utf8').replace(/\r/g, ''));
  const semana = fs.readdirSync(`${secret}/conteudo/${curso}`).find((s) => fs.existsSync(`${secret}/conteudo/${curso}/${s}/dia-${n}.json`));
  const dia = JSON.parse(fs.readFileSync(`${secret}/conteudo/${curso}/${semana}/dia-${n}.json`, 'utf8')), novos = dia.newTerms ?? [];
  const textos = [], pecas = [];
  const andar = (o, dentro) => { if (Array.isArray(o)) o.forEach((x) => andar(x, dentro)); else if (o && typeof o === 'object') { if (o.tipo) pecas.push(o); for (const [k, v] of Object.entries(o)) typeof v === 'string' ? ['txt', 'def', 'sub', 'leg', 'pergunta', 'titulo'].includes(k) && textos.push(v) : Array.isArray(v) && v.every((x) => typeof x === 'string') ? textos.push(...v) : andar(v); } };
  andar(r);
  let prosa = textos.join('\n');
  for (const t of novos) prosa = prosa.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), ' ');
  // O que a própria leitura do dia já usa está liberado: o linter do dia aprovou aquele texto.
  const leitura = dia.curatedContents.map((c) => c.bodyText ?? '').join('\n').toLowerCase();
  for (const [, g] of glo) if (g.dia > Number(n) && !g.nome.startsWith('`') && !leitura.includes(g.nome.toLowerCase()) && new RegExp(`(?<![\\p{L}])${g.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(prosa)) e.push(`termo do dia ${g.dia}: ${g.nome}`);
  for (const c of r.cenas) for (const f of c.falas) { const q = f.split(/\s+/).length; if (q > 24) e.push(`${c.k}: frase com ${q} palavras`); if (/[`→/_]/.test(f)) e.push(`${c.k}: símbolo na fala: ${f}`); }
  for (const p of pecas) for (const nome of [p.tipo === 'icone' ? p.nome : null, p.icone]) if (nome && !icones.includes(`  ${nome}: '`)) e.push(`ícone não existe: ${nome}`);
  if (!r.cenas.some((c) => c.pecas.some((p) => p.tipo === 'pausa') && c.pausa)) e.push('sem pausa para o aluno pensar');
  if (r.cenas.at(-1).pecas[0].tipo !== 'fecho') e.push('a última cena não é o fecho');
  for (const t of /[a-z]$/.test(id) ? [] : novos) if (!textos.join('\n').toLowerCase().includes(t.toLowerCase())) e.push(`aviso: termo novo fora do vídeo: ${t}`);
  if (fs.existsSync(`roteiros/${id}.dur.json`)) {
    const d = JSON.parse(fs.readFileSync(`roteiros/${id}.dur.json`, 'utf8'));
    const s = r.cenas.reduce((a, c) => a + 1 + (c.pausa ?? 0) + d[c.k].reduce((x, y) => x + y + 0.35, -0.35), 0);
    if (s < 75 || s > 130) e.push(`duração ${s.toFixed(0)} s (75 a 130)`);
  }
  erros += e.filter((x) => !x.startsWith('aviso')).length;
  console.log(`${id}: ${e.length ? '\n  ' + e.join('\n  ') : 'ok'}`);
}
process.exitCode = erros ? 1 : 0;
