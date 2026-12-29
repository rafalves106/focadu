import type { FC, ReactNode } from 'react';
import { useCurrentFrame } from 'remotion';
import dur from '../../roteiros/wstg-43.dur.json';
import { C, FPS, Fecho, Nota, Pausa, criarSessao, on } from '../base';

const { ini, fim, pausas, Tela, montar } = criarSessao('wstg-43', dur, { s1: 4 }, () => 'Contornar a autorização · WSTG-ATHZ-02');

/** Janela do site com o menu de quem está logado. `clique` (0 a 1) acende o botão. */
const Menu: FC<{ quem: string; botao: boolean; cor: string; op?: number; destaque?: number; clique?: number }> = ({ quem, botao, cor, op = 1, destaque = 0, clique = 0 }) => (
  <div style={{ width: 440, border: `3px solid ${cor}`, background: C.sup, opacity: op }}>
    <div style={{ padding: '12px 22px', fontSize: 34, color: cor, borderBottom: `3px solid ${C.st}` }}>{quem}</div>
    <div style={{ padding: 22, fontSize: 36, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ border: `3px solid ${C.st}`, padding: '10px 18px' }}>Meus pedidos</div>
      {botao
        ? <div style={{ border: `3px solid ${destaque > 0.5 ? C.ambar : C.st}`, background: clique > 0.5 ? C.ambar : destaque > 0.5 ? C.ambarT : C.sup, color: clique > 0.5 ? C.base : C.txt, padding: '10px 18px' }}>Excluir produto</div>
        : <div style={{ border: `3px dashed ${C.st}`, padding: '10px 18px', color: C.sec }}>sem botão</div>}
    </div>
  </div>
);

/** O pedido como ele sai do navegador. As linhas entram uma a uma (`l` = opacidade de cada linha). */
const Pedido: FC<{ sessao: string; cor: string; produto: number; l?: number[]; op?: number; largura?: number }> = ({ sessao, cor, produto, l = [1, 1, 1], op = 1, largura = 700 }) => (
  <div style={{ width: largura, border: `3px solid ${C.st}`, background: C.sup, padding: '20px 26px', fontSize: 36, lineHeight: 1.35, opacity: op, whiteSpace: 'pre' }}>
    <div style={{ opacity: l[0] }}>POST /admin/excluir-produto</div>
    <div style={{ opacity: l[1] }}>produto={produto}</div>
    <div style={{ opacity: l[2], color: cor }}>sessao={sessao}</div>
  </div>
);
const Resposta: FC<{ ok: boolean; op: number; cor?: string; children: ReactNode }> = ({ ok, op, cor, children }) => {
  const c = cor ?? (ok ? C.verde : C.verm);
  return <div style={{ border: `3px solid ${c}`, background: ok ? C.verdeT : C.vermT, color: c, padding: '14px 24px', fontSize: 38, opacity: op, width: 'fit-content', whiteSpace: 'pre' }}>{children}</div>;
};
const Linha: FC<{ children: ReactNode; gap?: number }> = ({ children, gap = 40 }) => <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap }}>{children}</div>;
const Seta: FC<{ op?: number }> = ({ op = 1 }) => <div style={{ fontSize: 60, color: C.verde, opacity: op }}>→</div>;

const C1 = () => {
  const f = useCurrentFrame(), t = ini('c1');
  return <Tela k="c1" titulo="A loja Vitrine"><Linha gap={70}>
    <Menu quem="administradora" cor={C.ambar} botao op={on(f, t[0] + 1)} destaque={on(f, t[2])} />
    <Menu quem="cliente" cor={C.verde} botao={false} op={on(f, t[0] + 1.4)} />
  </Linha><Nota op={on(f, t[1])}>Mesmo site, menus diferentes.</Nota></Tela>;
};
const C2 = () => {
  const f = useCurrentFrame(), t = ini('c2');
  return <Tela k="c2" titulo="O que o botão faz"><Linha gap={24}>
    <Menu quem="administradora" cor={C.ambar} botao destaque={1} clique={on(f, t[0] + 1.2)} />
    <Seta op={on(f, t[1])} />
    <Pedido sessao="administradora" cor={C.ambar} produto={10} largura={590} op={on(f, t[1] + 0.4)} l={[on(f, t[1] + 0.8), on(f, t[2] + 1.2), on(f, t[2] + 2.4)]} />
  </Linha>
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24, marginTop: 50, fontSize: 40, opacity: on(f, t[3]) }}>servidor responde: <Resposta ok op={1}>200 · Produto 10 excluído</Resposta></div></Tela>;
};
const C3 = () => {
  const f = useCurrentFrame(), t = ini('c3');
  return <Tela k="c3" titulo="O cliente não vê o botão"><Linha gap={60}>
    <Menu quem="cliente" cor={C.verde} botao={false} />
    <div style={{ width: 600, fontSize: 40 }}>
      <div style={{ opacity: on(f, t[1]) }}><span style={{ color: C.sec }}>Davi:</span> “Sem botão, ele não exclui nada.”</div>
      <div style={{ marginTop: 44, opacity: on(f, t[2] + 2.6) }}><span style={{ color: C.sec }}>no servidor, ainda existe:</span>
        <div style={{ border: `3px solid ${C.ambar}`, background: C.ambarT, padding: '16px 22px', marginTop: 14 }}>/admin/excluir-produto</div></div>
    </div>
  </Linha></Tela>;
};
const C4 = () => {
  const f = useCurrentFrame(), t = ini('c4');
  const trocou = f >= (t[2] + 0.3) * FPS;
  return <Tela k="c4" titulo="O teste do Bruno">
    <div style={{ textAlign: 'center', fontSize: 40, marginBottom: 36, color: C.sec }}>Bruno, com autorização e uma conta de cliente</div>
    <Linha><Pedido sessao={trocou ? 'cliente' : 'administradora'} cor={trocou ? C.verde : C.ambar} produto={11} op={on(f, t[1] + 1.5)} /></Linha>
    <Nota op={on(f, t[2] + 0.3)} cor={C.verde}>Só a sessão mudou.</Nota>
    <Nota op={on(f, t[3])}><span style={{ color: C.ambar }}>acesso direto</span>: pedir ao endereço, sem passar pela tela</Nota></Tela>;
};
const S1 = () => (
  <Tela k="s1" titulo="Pare e pense"><Linha><Pedido sessao="cliente" cor={C.verde} produto={11} /></Linha>
    <Pausa pergunta="O que o servidor responde?" entra={0.3} de={fim('s1')} dura={pausas.s1} /></Tela>
);
const S2 = () => {
  const f = useCurrentFrame(), t = ini('s2');
  return <Tela k="s2" titulo="O que o servidor respondeu"><Linha><Pedido sessao="cliente" cor={C.verde} produto={11} /></Linha>
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 30 }}><Resposta ok={false} op={on(f, t[0])}>200 · Produto 11 excluído</Resposta></div>
    <Nota op={on(f, t[1])}>Ele não olhou quem pediu.</Nota>
    <Nota op={on(f, t[2])}><span style={{ color: C.verm }}>rota sem proteção</span>: esqueceu a checagem de acesso</Nota></Tela>;
};
const S3 = () => {
  const f = useCurrentFrame(), t = ini('s3');
  const linha = (quem: string, cor: string, s: number, ok: boolean, resp: string) => (
    <div style={{ display: 'grid', gridTemplateColumns: '300px 60px 330px 60px 390px', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 30, fontSize: 38, opacity: on(f, s) }}>
      <div style={{ border: `3px solid ${cor}`, color: cor, padding: '14px 18px' }}>{quem}</div><Seta />
      <div style={{ border: `3px solid ${C.ambar}`, padding: '14px 18px' }}>é administrador?</div><Seta op={on(f, s + 0.4)} />
      <Resposta ok={ok} op={on(f, s + 0.4)}>{resp}</Resposta>
    </div>
  );
  return <Tela k="s3" titulo="O que faltava">
    <div style={{ textAlign: 'center', fontSize: 72, color: C.verde, opacity: on(f, t[0] + 0.8) }}>checagem de acesso</div>
    <div style={{ textAlign: 'center', fontSize: 40, color: C.sec, marginTop: 8, marginBottom: 26, opacity: on(f, t[1]) }}>o servidor confere o papel antes de agir</div>
    {linha('administradora', C.ambar, t[2], true, '200 · excluído')}
    {linha('cliente', C.verde, t[2] + 1.5, false, '403 · negado')}</Tela>;
};
const S4 = () => <Tela k="s4" titulo="O que levar"><Fecho t={ini('s4')} linhas={['Esconder o botão não protege o servidor.', 'Repita o pedido com a sessão de outro papel e compare as respostas.', 'Agora, a leitura.']} /></Tela>;

export default montar([['c1', C1], ['c2', C2], ['c3', C3], ['c4', C4], ['s1', S1], ['s2', S2], ['s3', S3], ['s4', S4]]);
