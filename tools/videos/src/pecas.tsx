/**
 * Vídeo descrito em dados (roteiros/<id>.json): cada cena tem as falas e as peças que entram junto com elas.
 * Em toda peça, `t` é o número da frase em que ela entra (0 = primeira; 1.5 = metade da segunda), nunca um tempo em segundos.
 */
import type { CSSProperties, FC } from 'react';
import { Easing, interpolate, spring, useCurrentFrame } from 'remotion';
import { C, FPS, Fecho, Pausa, criarSessao, on } from './base';
import { Icone } from './icones';

type Cor = 'verde' | 'verm' | 'ambar' | 'txt' | 'sec';
type Base = { t?: number; cor?: Cor };
export type Peca = Base & (
  | { tipo: 'texto'; txt: string; tam?: number }
  | { tipo: 'nome'; txt: string; def?: string; tdef?: number }
  | { tipo: 'icone'; nome: string; leg?: string; tam?: number }
  | { tipo: 'caixa'; txt: string; sub?: string; icone?: string; acende?: number; corAcesa?: Cor; larg?: number }
  | { tipo: 'seta'; txt?: string }
  | { tipo: 'linha'; itens: Peca[]; gap?: number }
  | { tipo: 'coluna'; itens: Peca[]; gap?: number }
  | { tipo: 'term'; titulo?: string; linhas: { txt: string; t?: number; cor?: Cor; digita?: boolean }[]; larg?: number; tam?: number }
  | { tipo: 'janela'; url: string; linhas: { txt: string; t?: number; cor?: Cor; botao?: boolean }[]; larg?: number }
  | { tipo: 'fala'; quem: string; txt: string }
  | { tipo: 'lista'; itens: { txt: string; t?: number; marca?: 'ok' | 'x' | '?' | '-'; tmarca?: number }[]; larg?: number; tam?: number }
  | { tipo: 'tempo'; itens: { txt: string; t?: number; cor?: Cor }[]; faixa?: { de: number; ate: number; txt: string; t: number; cor?: Cor } }
  | { tipo: 'barras'; itens: { txt: string; v: number; t?: number; cor?: Cor }[]; alt?: number; max?: number; larg?: number }
  | { tipo: 'tabela'; cab: string[]; linhas: { cel: string[]; t?: number; cores?: (Cor | null)[] }[]; larg?: number[] }
  | { tipo: 'troca'; estados: Peca[] }
  /** Um texto só, com um pedaço aceso por vez e a legenda dele embaixo. */
  | { tipo: 'partes'; partes: { txt: string; t?: number; leg?: string; cor?: Cor }[]; tam?: number }
  /** Nós parados e um pacote que viaja de um para o outro; o nó acende quando o pacote chega. */
  | { tipo: 'fluxo'; nos: { txt: string; icone: string; sub?: string }[]; viagens: { de: number; ate: number; t: number; txt: string; cor?: Cor }[] }
  /** Código com a linha em foco acesa e as outras apagadas. */
  | { tipo: 'codigo'; titulo?: string; linhas: string[]; focos: { t: number; linhas: number[]; leg?: string; cor?: Cor }[]; larg?: number; tam?: number }
  | { tipo: 'pausa'; pergunta: string }
  | { tipo: 'fecho'; linhas: string[] }
);
export type CenaDados = { k: string; titulo: string; falas: string[]; pausa?: number; pecas: Peca[] };
export type Roteiro = { rotulo: string; cenas: CenaDados[] };

const FUNDO: Record<Cor, string> = { verde: C.verdeT, verm: C.vermT, ambar: C.ambarT, txt: C.sup, sec: C.sup };

export function sessaoDeDados(id: string, r: Roteiro, dur: Record<string, number[]>) {
  const s = criarSessao(id, dur, Object.fromEntries(r.cenas.map((c) => [c.k, c.pausa ?? 0])), () => r.rotulo);

  const Cena: FC<{ c: CenaDados }> = ({ c }) => {
    const f = useCurrentFrame(), ini = s.ini(c.k), d = dur[c.k];
    /** Frase -> segundo. */
    const seg = (t = 0) => { const i = Math.min(Math.floor(t), ini.length - 1); return ini[i] + (t - i) * d[i]; };
    const op = (t?: number) => on(f, seg(t));
    const pulo = (t?: number): CSSProperties => {
      const q = f - seg(t) * FPS;
      return { opacity: op(t), transform: `translateY(${(1 - spring({ frame: q, fps: FPS, config: { damping: 16 } })) * 18}px)` };
    };
    const Um = ({ p }: { p: Peca }) => {
      const cor = C[p.cor ?? 'txt'];
      switch (p.tipo) {
        case 'texto': return <div style={{ ...pulo(p.t), fontSize: p.tam ?? 44, color: cor, textAlign: 'center', maxWidth: 1100 }}>{p.txt}</div>;
        case 'nome': return <div style={{ ...pulo(p.t), textAlign: 'center' }}><div style={{ fontSize: 80, lineHeight: 1, color: C[p.cor ?? 'verde'] }}>{p.txt}</div>
          {p.def && <div style={{ fontSize: 42, color: C.sec, marginTop: 14, maxWidth: 1060, opacity: op(p.tdef ?? p.t) }}>{p.def}</div>}</div>;
        case 'icone': return <div style={{ ...pulo(p.t), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, fontSize: 36, color: C.txt, textAlign: 'center', maxWidth: 330 }}><Icone nome={p.nome} cor={C[p.cor ?? 'verde']} tam={p.tam} />{p.leg}</div>;
        case 'caixa': {
          const acesa = p.acende !== undefined && f >= seg(p.acende) * FPS, k = acesa ? (p.corAcesa ?? 'verde') : p.cor;
          return <div style={{ ...pulo(p.t), display: 'flex', alignItems: 'center', gap: 20, border: `3px solid ${k ? C[k] : C.st}`, background: k ? FUNDO[k] : C.sup, padding: '16px 24px', fontSize: 38, lineHeight: 1.1, width: p.larg, color: k && k !== 'sec' ? C[k] : k === 'sec' ? C.sec : C.txt }}>
            {p.icone && <Icone nome={p.icone} cor={k ? C[k] : C.txt} tam={64} />}<div>{p.txt}{p.sub && <div style={{ fontSize: 30, color: C.sec, marginTop: 6 }}>{p.sub}</div>}</div></div>;
        }
        case 'seta': return <div style={{ opacity: op(p.t), color: C[p.cor ?? 'verde'], fontSize: 58, lineHeight: 0.8, textAlign: 'center' }}>→{p.txt && <div style={{ fontSize: 28, marginTop: 12 }}>{p.txt}</div>}</div>;
        case 'linha': return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: p.gap ?? 36 }}>{p.itens.map((x, i) => <Um key={i} p={x} />)}</div>;
        case 'coluna': return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: p.gap ?? 18 }}>{p.itens.map((x, i) => <Um key={i} p={x} />)}</div>;
        case 'term': return <div style={{ ...pulo(p.t), width: p.larg ?? 900, border: `3px solid ${C.st}`, background: '#050505' }}>
          {p.titulo && <div style={{ padding: '8px 22px', fontSize: 28, color: C.sec, borderBottom: `3px solid ${C.st}`, background: C.alt }}>{p.titulo}</div>}
          <div style={{ padding: '18px 24px', fontSize: p.tam ?? 36, lineHeight: 1.3, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{p.linhas.map((l, i) => {
            const de = seg(l.t ?? p.t) * FPS, n = l.digita ? Math.floor(interpolate(f, [de, de + l.txt.length * 1.2], [0, l.txt.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })) : l.txt.length;
            return <div key={i} style={{ color: C[l.cor ?? 'txt'], opacity: on(f, seg(l.t ?? p.t), 4) }}>{l.txt.slice(0, n)}<span style={{ opacity: 0 }}>{l.txt.slice(n) || ' '}</span></div>;
          })}</div></div>;
        case 'janela': return <div style={{ ...pulo(p.t), width: p.larg ?? 620, border: `3px solid ${p.cor ? cor : C.st}`, background: C.sup }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 18px', borderBottom: `3px solid ${C.st}`, background: C.alt }}>
            {[C.verm, C.ambar, C.verde].map((x) => <div key={x} style={{ width: 14, height: 14, background: x }} />)}<div style={{ fontSize: 30, color: C.sec, marginLeft: 8 }}>{p.url}</div></div>
          <div style={{ padding: '18px 22px', fontSize: 36, display: 'flex', flexDirection: 'column', gap: 12 }}>{p.linhas.map((l, i) => (
            <div key={i} style={{ ...pulo(l.t ?? p.t), color: C[l.cor ?? 'txt'], ...(l.botao ? { border: `3px solid ${C[l.cor ?? 'sec']}`, padding: '6px 16px' } : {}) }}>{l.txt}</div>))}</div></div>;
        case 'fala': return <div style={{ ...pulo(p.t), display: 'flex', alignItems: 'center', gap: 26 }}><div style={{ textAlign: 'center', fontSize: 32, color: C[p.cor ?? 'ambar'] }}><Icone nome="pessoa" cor={C[p.cor ?? 'ambar']} tam={96} /><div>{p.quem}</div></div>
          <div style={{ border: `3px solid ${C.st}`, background: C.sup, padding: '18px 26px', fontSize: 42, lineHeight: 1.15, maxWidth: 780 }}>“{p.txt}”</div></div>;
        case 'lista': return <div style={{ width: p.larg ?? 900, display: 'flex', flexDirection: 'column', gap: 16, fontSize: p.tam ?? 42 }}>{p.itens.map((x, i) => {
          const m = { ok: ['✓', C.verde], x: ['✗', C.verm], '?': ['?', C.ambar], '-': ['▪', C.verde] }[x.marca ?? '-'];
          return <div key={i} style={{ ...pulo(x.t ?? p.t), display: 'flex', gap: 22, lineHeight: 1.1 }}><span style={{ color: m[1], width: 34, flexShrink: 0, opacity: x.tmarca === undefined ? 1 : op(x.tmarca) }}>{m[0]}</span><span>{x.txt}</span></div>; })}</div>;
        case 'tempo': { const n = p.itens.length; return <div style={{ position: 'relative', width: 1120, height: p.faixa ? 250 : 150 }}>
          <div style={{ position: 'absolute', left: 560 / n, right: 560 / n, top: 22, height: 8, background: C.st }} />
          {p.faixa && <div style={{ position: 'absolute', left: ((p.faixa.de + 0.5) * 1120) / n, width: (((p.faixa.ate - p.faixa.de) * 1120) / n) * on(f, seg(p.faixa.t), 40), top: 17, height: 18, background: C[p.faixa.cor ?? 'verm'] }} />}
          {p.faixa && <div style={{ position: 'absolute', left: ((p.faixa.de + 0.5) * 1120) / n, width: ((p.faixa.ate - p.faixa.de) * 1120) / n, top: 180, textAlign: 'center', fontSize: 42, color: C[p.faixa.cor ?? 'verm'], opacity: op(p.faixa.t) }}>{p.faixa.txt}</div>}
          {p.itens.map((x, i) => <div key={i} style={{ position: 'absolute', left: (i * 1120) / n, width: 1120 / n, textAlign: 'center', opacity: op(x.t ?? p.t) }}><div style={{ width: 44, height: 44, margin: '4px auto 16px', background: C[x.cor ?? 'verde'], border: `6px solid ${C.base}`, boxSizing: 'border-box' }} /><div style={{ fontSize: 34, lineHeight: 1.05, padding: '0 8px' }}>{x.txt}</div></div>)}</div>; }
        case 'barras': { const max = p.max ?? Math.max(...p.itens.map((x) => x.v)), h = p.alt ?? 260, larg = p.larg ?? 170; return <div style={{ display: 'flex', alignItems: 'flex-end', gap: larg / 4, height: h + 86 }}>{p.itens.map((x, i) => (
          <div key={i} style={{ width: larg, textAlign: 'center', fontSize: 34, lineHeight: 1.05, opacity: op(x.t ?? p.t) }}><div style={{ height: ((h * x.v) / max) * on(f, seg(x.t ?? p.t), 24), background: C[x.cor ?? 'verde'], marginBottom: 14 }} /><div style={{ height: 72 }}>{x.txt}</div></div>))}</div>; }
        case 'tabela': return <div style={{ ...pulo(p.t), fontSize: 36, border: `3px solid ${C.st}` }}>{[{ cel: p.cab, t: p.t, cores: p.cab.map(() => 'sec' as Cor) }, ...p.linhas].map((l, i) => (
          <div key={i} style={{ display: 'flex', background: i ? C.sup : C.alt, borderTop: i ? `3px solid ${C.st}` : 'none', opacity: op(l.t ?? p.t) }}>{l.cel.map((x, j) => <div key={j} style={{ width: p.larg?.[j] ?? 1080 / l.cel.length, boxSizing: 'border-box', padding: '14px 22px', color: C[l.cores?.[j] ?? 'txt'], lineHeight: 1.1 }}>{x}</div>)}</div>))}</div>;
        case 'troca': { const v = p.estados.filter((e, i) => i === 0 || f >= seg(e.t) * FPS).at(-1)!; return <Um p={v} />; }
        case 'partes': { const atual = p.partes.filter((x) => x.t !== undefined && f >= seg(x.t) * FPS).at(-1), k = atual?.cor ?? 'verde'; return <div style={{ ...pulo(p.t), width: 1140, textAlign: 'center' }}>
          <div style={{ border: `3px solid ${C.st}`, background: '#050505', padding: '26px 24px', fontSize: p.tam ?? 42, lineHeight: 1.45, wordBreak: 'break-all' }}>{p.partes.map((x, i) => <span key={i} style={x === atual ? { display: 'inline-block', color: C[k], background: FUNDO[k], boxShadow: `0 4px 0 ${C[k]}` } : { display: 'inline-block', color: x.t !== undefined && f >= seg(x.t) * FPS ? C.txt : C.sec }}>{x.txt}</span>)}</div>
          <div style={{ height: 110, marginTop: 30, fontSize: 48, lineHeight: 1.1, color: C[k], opacity: atual ? op(atual.t) : 0 }}>{atual?.leg}</div></div>; }
        case 'fluxo': { const n = p.nos.length, x = (i: number) => ((i + 0.5) * 1140) / n, atual = p.viagens.filter((v) => f >= seg(v.t) * FPS).at(-1);
          const anda = (v: { t: number }) => interpolate(f, [seg(v.t) * FPS, seg(v.t) * FPS + 36], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
          return <div style={{ ...pulo(p.t), position: 'relative', width: 1140, height: 330 }}>
            <div style={{ position: 'absolute', left: x(0), right: 1140 - x(n - 1), top: 34, borderTop: `4px dashed ${C.st}` }} />
            {atual && <div style={{ position: 'absolute', top: 0, left: x(atual.de) + (x(atual.ate) - x(atual.de)) * anda(atual), transform: 'translateX(-50%)', border: `3px solid ${C[atual.cor ?? 'ambar']}`, background: FUNDO[atual.cor ?? 'ambar'], color: C[atual.cor ?? 'ambar'], fontSize: 34, padding: '12px 20px', whiteSpace: 'nowrap', opacity: op(atual.t) }}>{atual.txt}</div>}
            {p.nos.map((no, i) => { const v = p.viagens.filter((w) => w.ate === i && f >= seg(w.t) * FPS + 32).at(-1), k = v ? (v.cor ?? 'ambar') : undefined; return <div key={i} style={{ position: 'absolute', top: 100, left: x(i) - 160, width: 320, height: 220, boxSizing: 'border-box', border: `3px solid ${k ? C[k] : C.st}`, background: k ? FUNDO[k] : C.sup, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 38, lineHeight: 1.05, textAlign: 'center' }}><Icone nome={no.icone} cor={k ? C[k] : C.txt} tam={84} />{no.txt}{no.sub && <div style={{ fontSize: 28, color: C.sec }}>{no.sub}</div>}</div>; })}</div>; }
        case 'codigo': { const foco = p.focos.filter((x) => f >= seg(x.t) * FPS).at(-1), k = foco?.cor ?? 'verde'; return <div style={{ ...pulo(p.t), width: p.larg ?? 1080 }}><div style={{ border: `3px solid ${C.st}`, background: '#050505' }}>
          {p.titulo && <div style={{ padding: '8px 22px', fontSize: 28, color: C.sec, borderBottom: `3px solid ${C.st}`, background: C.alt }}>{p.titulo}</div>}
          <div style={{ padding: '14px 0', fontSize: p.tam ?? 36, lineHeight: 1.4, whiteSpace: 'pre' }}>{p.linhas.map((l, i) => { const a = foco?.linhas.includes(i); return <div key={i} style={{ padding: '0 24px', borderLeft: `8px solid ${a ? C[k] : 'transparent'}`, background: a ? FUNDO[k] : 'transparent', color: a ? C[k] : C.txt, opacity: foco && !a ? 0.45 : 1 }}>{l || ' '}</div>; })}</div></div>
          {p.focos.length > 0 && <div style={{ height: 60, marginTop: 24, fontSize: 46, textAlign: 'center', color: C[k], opacity: foco ? op(foco.t) : 0 }}>{foco?.leg}</div>}</div>; }
        case 'pausa': return <Pausa pergunta={p.pergunta} entra={seg(p.t)} de={s.fim(c.k)} dura={c.pausa ?? 4} />;
        case 'fecho': return <Fecho linhas={p.linhas} t={ini} />;
      }
    };
    return <s.Tela k={c.k} titulo={c.titulo}><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>{c.pecas.map((p, i) => <Um key={i} p={p} />)}</div></s.Tela>;
  };
  return s.montar(r.cenas.map((c) => [c.k, () => <Cena c={c} />]));
}
