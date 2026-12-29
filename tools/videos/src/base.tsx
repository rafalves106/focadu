import type { FC, ReactNode } from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, Series, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont as vt } from '@remotion/google-fonts/VT323';
import { loadFont as sk } from '@remotion/google-fonts/Silkscreen';

const TEXTO = vt('normal', { subsets: ['latin', 'latin-ext'] }).fontFamily;
const ROTULO = sk('normal', { subsets: ['latin'] }).fontFamily;

/** Mesmos tokens do app (frontend/src/index.css). */
export const C = {
  base: '#0a0a0a', sup: '#151515', alt: '#1e1e1e', verde: '#39ff6a', verdeT: '#0f2a17', verm: '#ff3b3b', vermT: '#2a0c0c',
  ambar: '#ffb800', ambarT: '#2a2000', txt: '#f5f5f5', sec: '#b4b4b4', st: '#3a3a3a',
};
export const FPS = 30;
const INICIO = 0.3, ENTRE = 0.35, FOLGA = 0.7;

/** 0 -> 1 a partir do segundo `s`, em `d` quadros. */
export const on = (f: number, s: number, d = 10) =>
  interpolate(f, [s * FPS, s * FPS + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });

type Cena = [chave: string, cena: FC];

/**
 * Uma sessão: durações de cada frase narrada (geradas por scripts/narrar.py) e pausas extras por cena, em segundos.
 * A animação é presa ao início da FRASE (`ini`), nunca a um tempo chutado: trocar a voz não quebra a sincronia.
 */
export function criarSessao(id: string, dur: Record<string, number[]>, pausas: Record<string, number>, rotulo: (k: string) => string) {
  const ini = (k: string) => dur[k].map((_, i) => INICIO + dur[k].slice(0, i).reduce((a, b) => a + b + ENTRE, 0));
  /** Segundo em que a última frase da cena termina. */
  const fim = (k: string) => ini(k).at(-1)! + dur[k].at(-1)!;
  const quadros = (k: string) => Math.round((fim(k) + FOLGA + (pausas[k] ?? 0)) * FPS);
  const Tela: FC<{ k: string; titulo: string; children: ReactNode }> = ({ k, titulo, children }) => (
    <AbsoluteFill style={{ background: C.base, color: C.txt, fontFamily: TEXTO, fontVariantLigatures: 'none', padding: 56 }}>
      {ini(k).map((t, i) => (
        <Sequence key={i} from={Math.round(t * FPS)} layout="none"><Audio src={staticFile(`${id}/${k}-${i}.wav`)} /></Sequence>
      ))}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: ROTULO, fontSize: 18, color: C.sec }}>
        <span style={{ color: C.verde }}>{titulo}</span><span>{rotulo(k)}</span>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>{children}</div>
    </AbsoluteFill>
  );
  const montar = (cenas: Cena[]) => ({
    id,
    quadros: cenas.reduce((a, [k]) => a + quadros(k), 0),
    Video: () => <Series>{cenas.map(([k, X]) => <Series.Sequence key={k} durationInFrames={quadros(k)}><X /></Series.Sequence>)}</Series>,
  });
  return { ini, fim, pausas, Tela, montar };
}

export const Nota: FC<{ children: ReactNode; cor?: string; op?: number }> = ({ children, cor = C.txt, op = 1 }) => (
  <div style={{ textAlign: 'center', fontSize: 44, marginTop: 44, color: cor, opacity: op }}>{children}</div>
);

/** Pergunta da Focada com a barra de tempo para o aluno pensar. */
export const Pausa: FC<{ pergunta: string; entra: number; de: number; dura: number }> = ({ pergunta, entra, de, dura }) => {
  const f = useCurrentFrame();
  const resta = 1 - interpolate(f, [de * FPS, (de + dura) * FPS], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30, marginTop: 50, opacity: on(f, entra) }}>
      <Img src={staticFile('focada-neutra.png')} style={{ height: 170, imageRendering: 'pixelated' }} />
      <div style={{ fontSize: 50 }}>{pergunta}
        <div style={{ height: 14, width: 460, background: C.alt, marginTop: 20 }}><div style={{ height: 14, background: C.verde, width: `${100 * resta}%` }} /></div>
      </div>
    </div>
  );
};

/** Fechamento: a Focada e até 3 linhas, uma por frase narrada. */
export const Fecho: FC<{ linhas: string[]; t: number[] }> = ({ linhas, t }) => {
  const f = useCurrentFrame();
  const cores = [C.txt, C.verde, C.sec];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 44, justifyContent: 'center' }}>
      <Img src={staticFile('focada-neutra.png')} style={{ height: 230, imageRendering: 'pixelated' }} />
      <div style={{ fontSize: 48, lineHeight: 1.2, width: 800 }}>
        {linhas.map((l, i) => <div key={i} style={{ color: cores[i], marginTop: i ? 26 : 0, opacity: on(f, t[i]) }}>{l}</div>)}
      </div>
    </div>
  );
};
