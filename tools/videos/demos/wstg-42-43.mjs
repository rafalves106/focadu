// Mecanismos dos vídeos 42a, 42b, 43a e 43b, executados de verdade só em 127.0.0.1: node demos/wstg-42-43.mjs
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const abertos = [], ligar = (f) => new Promise((ok) => { const s = http.createServer(async (q, r) => { let c = ''; for await (const x of q) c += x; const v = await f(q, c), [st, t] = Array.isArray(v) ? v : [200, v]; r.writeHead(st); r.end(t); }); abertos.push(s); s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}`)); });
const ler = async (u, o) => { const r = await fetch(u, o); return `${r.status} ${await r.text()}`; };

console.log('## 42: o servidor busca o que o valor manda');
const fora = await ligar(() => 'conteúdo do outro servidor'), interno = await ligar(() => 'serviço interno');
const disco = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'demo-')), 'exemplo.txt'); fs.writeFileSync(disco, 'arquivo do disco');
const buscar = async (v) => (v.startsWith('http://') ? (await fetch(v)).text() : v.startsWith('file://') ? fs.readFileSync(new URL(v), 'utf8') : v === 'content' ? 'conteúdo da página' : 'não encontrado');
for (const lista of [false, true]) {
  const s = await ligar(async (q) => { const v = new URL(q.url, 'http://x').searchParams.get('file'); return lista && v !== 'content' ? [403, 'recusado'] : [200, await buscar(v)]; });
  for (const [n, v] of [['content', 'content'], ['http://outro-site', fora], ['file:///...', pathToFileURL(disco).href], ['http://localhost:porta', interno]]) console.log(`${lista ? 'só nomes conhecidos' : 'aceita protocolos '} | file=${n} => ${await ler(`${s}/?file=${encodeURIComponent(v)}`)}`);
}
fs.rmSync(path.dirname(disco), { recursive: true });

console.log('## 43: sessão, papel, dono do dado e cabeçalho');
for (const confere of [false, true]) {
  const SES = { adm: ['administrador', 'conta 0'], c1: ['cliente', 'conta 1'], c2: ['cliente', 'conta 2'] };
  const app = await ligar((q) => {
    const rota = q.headers['x-original-url'] ?? q.url, eu = SES[q.headers.cookie?.replace('sessao=', '')];
    if (rota === '/') return [200, 'página inicial'];
    if (rota === '/admin/excluir-produto') return confere && eu?.[0] !== 'administrador' ? [403, 'Acesso negado'] : [200, 'Produto excluído'];
    if (rota === '/dados/conta-1') return confere && eu?.[1] !== 'conta 1' ? [403, 'Acesso negado'] : [200, 'dados privados da conta 1'];
    return [404, 'Não encontrado'];
  });
  const barreira = await ligar(async (q) => { if (q.url.startsWith('/admin')) return [403, 'barrado na frente']; const r = await fetch(app + q.url, { headers: { cookie: q.headers.cookie ?? '', ...(q.headers['x-original-url'] ? { 'x-original-url': q.headers['x-original-url'] } : {}) } }); return [r.status, await r.text()]; });
  console.log(confere ? '# rota confere o papel' : '# rota sem proteção');
  const p = async (n, base, rota, sessao, h = {}) => console.log(`${n} => ${await ler(base + rota, { headers: { ...(sessao ? { cookie: `sessao=${sessao}` } : {}), ...h } })}`);
  await p('excluir, sessão da administradora', app, '/admin/excluir-produto', 'adm');
  await p('excluir, sessão de cliente', app, '/admin/excluir-produto', 'c1');
  await p('excluir, sem login', app, '/admin/excluir-produto');
  await p('excluir, sessão encerrada', app, '/admin/excluir-produto', 'antiga');
  await p('dados da conta 1, sessão da conta 2', app, '/dados/conta-1', 'c2');
  await p('barreira, /admin direto', barreira, '/admin/excluir-produto', 'c1');
  await p('barreira, X-Original-URL: /nao-existe', barreira, '/', 'c1', { 'x-original-url': '/nao-existe' });
  await p('barreira, X-Original-URL: /admin/excluir-produto', barreira, '/', 'c1', { 'x-original-url': '/admin/excluir-produto' });
}
abertos.forEach((s) => { s.closeAllConnections(); s.close(); });
