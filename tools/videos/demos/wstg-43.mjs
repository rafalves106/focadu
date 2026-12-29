// Demonstração do vídeo da sessão 43: o botão some do menu do cliente, mas a rota só fica protegida quando ELA confere o papel.
// Roda de verdade (node demos/wstg-43.mjs) e a saída vai para o log do dia.
import http from 'node:http';
const SESSOES = { 'sessao-da-administradora': 'administrador', 'sessao-do-cliente': 'cliente' };
const menu = (papel) => ['Meus pedidos', ...(papel === 'administrador' ? ['Excluir produto'] : [])];
function criar(comChecagem) {
  const produtos = new Set(['10', '11', '12']);
  return http.createServer(async (req, res) => {
    const papel = SESSOES[/sessao=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]];
    let corpo = '';
    for await (const c of req) corpo += c;
    const responder = (status, texto) => { res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }); res.end(texto); };
    if (req.url === '/menu') return responder(200, menu(papel).join(' | '));
    if (req.method === 'POST' && req.url === '/admin/excluir-produto') {
      if (comChecagem && papel !== 'administrador') return responder(403, 'Acesso negado');
      const produto = new URLSearchParams(corpo).get('produto');
      return produtos.delete(produto) ? responder(200, `Produto ${produto} excluído`) : responder(404, 'Produto não existe');
    }
    responder(404, 'Não encontrado');
  });
}
async function rodar(titulo, comChecagem) {
  const s = criar(comChecagem);
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  const pedir = async (rota, sessao, corpo) => {
    const r = await fetch(base + rota, { method: corpo ? 'POST' : 'GET', headers: { cookie: `sessao=${sessao}` }, body: corpo });
    console.log(`${corpo ? 'POST' : 'GET'} ${rota}${corpo ? ` ${corpo}` : ''} | sessao=${sessao} => ${r.status} ${await r.text()}`);
  };
  console.log(`## ${titulo}`);
  await pedir('/menu', 'sessao-da-administradora');
  await pedir('/menu', 'sessao-do-cliente');
  await pedir('/admin/excluir-produto', 'sessao-da-administradora', 'produto=10');
  await pedir('/admin/excluir-produto', 'sessao-do-cliente', 'produto=11');
  await new Promise((ok) => s.close(ok));
}
await rodar('Rota sem checagem de acesso', false);
await rodar('Rota com checagem de acesso', true);
