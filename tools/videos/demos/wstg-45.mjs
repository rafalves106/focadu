// Mecanismos dos vídeos 45a e 45b, executados de verdade só em 127.0.0.1: node demos/wstg-45.mjs
import http from 'node:http';

const DONO = { 16: 'outra', 17: 'cliente' };
for (const confere of [false, true]) {
  console.log(confere ? '# o servidor confere quem pede em cada requisição' : '# o servidor só confere o login');
  const senha = { cliente: 'a', outra: 'b' };
  const s = http.createServer((q, r) => {
    const eu = q.headers.cookie.replace('sessao=', ''), u = new URL(q.url, 'http://x'), p = u.searchParams;
    const dono = u.pathname === '/compra' ? DONO[p.get('pedido')] : p.get('user');
    if (confere && dono !== eu) { r.writeHead(403); return r.end('Acesso negado'); }
    if (u.pathname === '/changepassword') { senha[p.get('user')] = 'nova'; return r.end(`senha de "${p.get('user')}" mudada`); }
    r.end(`Compra ${p.get('pedido')}, da conta "${dono}"`);
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  for (const rota of ['/compra?pedido=17', '/compra?pedido=16', '/changepassword?user=outra']) {
    const r = await fetch(`http://127.0.0.1:${s.address().port}${rota}`, { headers: { cookie: 'sessao=cliente' } });
    console.log(`conta "cliente": ${rota} => ${r.status} ${await r.text()}`);
  }
  s.closeAllConnections(); s.close();
}
