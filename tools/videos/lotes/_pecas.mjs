// Atalhos para escrever os lotes. `t` = número da frase em que a peça entra (0 = primeira; 1.5 = metade da segunda).
const so = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
export const T = (txt, t, cor, tam) => so({ tipo: 'texto', txt, t, cor, tam });
export const N = (txt, def, t, cor) => so({ tipo: 'nome', txt, def, t, cor });
export const I = (nome, leg, t, cor, tam = 140) => so({ tipo: 'icone', nome, leg, t, cor, tam });
export const X = (txt, t, o = {}) => so({ tipo: 'caixa', txt, t, ...o });
export const S = (t, txt, cor) => so({ tipo: 'seta', t, txt, cor });
export const L = (...itens) => ({ tipo: 'linha', gap: typeof itens[0] === 'number' ? itens.shift() : 40, itens });
export const V = (...itens) => ({ tipo: 'coluna', itens });
const ln = (l) => (Array.isArray(l) ? so({ txt: l[0], t: l[1], cor: l[2] }) : l);
export const TM = (titulo, linhas, o = {}) => so({ tipo: 'term', titulo, linhas: linhas.map(ln), ...o });
export const J = (url, linhas, o = {}) => so({ tipo: 'janela', url, linhas: linhas.map(ln), ...o });
export const FA = (quem, txt, t, cor) => so({ tipo: 'fala', quem, txt, t, cor });
export const LI = (itens, o = {}) => so({ tipo: 'lista', itens: itens.map(([txt, t, marca, tmarca]) => so({ txt, t, marca, tmarca })), ...o });
export const TP = (itens, faixa, t) => so({ tipo: 'tempo', itens: itens.map(ln), faixa, t });
export const TB = (cab, linhas, larg, t) => so({ tipo: 'tabela', cab, linhas: linhas.map(([cel, tt, cores]) => so({ cel, t: tt, cores })), larg, t });
/** Texto com um pedaço aceso por vez: [txt, t, legenda, cor]. */
export const PT = (partes, o = {}) => so({ tipo: 'partes', partes: partes.map(([txt, t, leg, cor]) => so({ txt, t, leg, cor })), ...o });
/** Nós [txt, icone, sub] e viagens [de, ate, t, txt, cor]. */
export const FX = (nos, viagens, t) => so({ tipo: 'fluxo', nos: nos.map(([txt, icone, sub]) => so({ txt, icone, sub })), viagens: viagens.map(([de, ate, tt, txt, cor]) => so({ de, ate, t: tt, txt, cor })), t });
/** Código e focos [t, [linhas], legenda, cor]. */
export const CD = (titulo, linhas, focos, o = {}) => so({ tipo: 'codigo', titulo, linhas, focos: focos.map(([t, l, leg, cor]) => so({ t, linhas: l, leg, cor })), ...o });
export const TR = (...estados) => ({ tipo: 'troca', estados });
export const C = (titulo, falas, ...pecas) => ({ titulo, falas, pecas });
export const P = (pergunta, falas, ...pecas) => ({ titulo: 'Pare e pense', falas, pausa: 4, pecas: [...pecas, { tipo: 'pausa', pergunta }] });
export const F = (falas, a, b) => ({ titulo: 'O que levar', falas, pecas: [{ tipo: 'fecho', linhas: [a, b, 'Agora, a leitura.'] }] });
/** Monta o roteiro e numera as cenas. */
export const V1 = (rotulo, ...cenas) => ({ rotulo, cenas: cenas.map((c, i) => ({ k: `c${i + 1}`, ...c })) });
