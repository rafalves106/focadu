// Mecanismos dos vídeos 44a e 44b, executados de verdade só em 127.0.0.1: node demos/wstg-44.mjs
import http from 'node:http';

const abertos = [], ligar = (f) => new Promise((ok) => { const s = http.createServer(async (q, r) => { let c = ''; for await (const x of q) c += x; const [st, t] = f(q, new URLSearchParams(c)); r.writeHead(st); r.end(t); }); abertos.push(s); s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}`)); });
const pedir = async (base, rota, sessao, corpo, h = {}) => { const r = await fetch(base + rota, { method: 'POST', headers: { cookie: `sessao=${sessao}`, ...h }, body: new URLSearchParams(corpo) }); return `${r.status} ${await r.text()}`; };
const GRUPO = { dentro: 'grp001', fora: 'grp002' }, PAPEL = { c1: 'cliente' };

for (const confere of [false, true]) {
  console.log(confere ? '# o servidor confere com a própria sessão' : '# o servidor confia no que veio do cliente');
  const falhas = {};
  const app = await ligar((q, p) => {
    const eu = q.headers.cookie.replace('sessao=', '');
    if (q.url === '/user/viewOrder.jsp') return confere && GRUPO[eu] !== p.get('groupID') ? [403, 'Acesso negado'] : [200, `Pedido ${p.get('orderID')}`];
    if (q.url === '/painel') return (confere ? PAPEL[eu] : p.get('profile')) === 'SysAdmin' ? [200, 'Painel de administração'] : [200, 'Painel do cliente'];
    const ip = confere ? q.socket.remoteAddress : (q.headers['x-forwarded-for'] ?? q.socket.remoteAddress);
    return [401, `senha errada, tentativa ${(falhas[ip] = (falhas[ip] ?? 0) + 1)} deste IP`];
  });
  for (const s of ['dentro', 'fora']) console.log(`pedido 0001, usuário ${s} do grupo => ${await pedir(app, '/user/viewOrder.jsp', s, { groupID: 'grp001', orderID: '0001' })}`);
  for (const v of ['cliente', 'SysAdmin']) console.log(`profile=${v} => ${await pedir(app, '/painel', 'c1', { profile: v })}`);
  for (const ip of ['203.0.113.1', '203.0.113.2']) console.log(`login, X-Forwarded-For: ${ip} => ${await pedir(app, '/login', 'c1', {}, { 'x-forwarded-for': ip })}`);
}
abertos.forEach((s) => { s.closeAllConnections(); s.close(); });
