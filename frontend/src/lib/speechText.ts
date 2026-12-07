/**
 * Fase 119 (tutor de leitura): prepara o Texto Cru da leitura pra ser FALADO pelo navegador. A leitura e markdown
 * (titulos "####", caixa "> Em uma frase", listas, links, codigo); ler os simbolos em voz alta soaria como erro, e um bloco
 * de codigo ou diagrama nao se le - sai da fala. Funcoes puras, sem navegador.
 */

/** Marca de "aqui acaba uma ideia" (fim de titulo, item de lista, paragrafo): vira ponto final se a linha nao tinha pontuacao. */
const BREAK = '\u0001';
const AFTER_BREAK = new RegExp(`([^.!?:;,\\s])\\s*${BREAK}[\\s${BREAK}]*`, 'g');

/**
 * Markdown da leitura -> texto corrido pra falar. Bloco cercado (codigo, diagrama) e descartado, nunca lido. So titulo, item de
 * lista, linha de tabela e linha em branco viram pausa: uma frase quebrada em duas linhas (citacao, paragrafo) continua uma frase.
 */
export function toSpeechText(markdown: string): string {
  const spoken = clean(markdown);
  // So pontuacao sobrou (unidade que era so diagrama ou codigo): nada pra falar, o navegador leria "ponto".
  return /[\p{L}\p{N}]/u.test(spoken) ? spoken : '';
}

function clean(markdown: string): string {
  // Bloco cercado inteiro. Fence nunca fechado cai como prosa (mesma regra de splitFences), entao so remove o par completo.
  const lines = markdown.replace(/```[\s\S]*?```/g, '\n\n').split('\n');
  const parts: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      parts.push(BREAK);
      continue;
    }
    if (/^\|?[\s:|-]{3,}\|?$/.test(line)) continue; // separador de tabela
    const block = /^(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|\|)/.test(line);
    const text = line
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^(?:[-*+]|\d+[.)])\s+/, '')
      .replace(/^\|\s*|\s*\|$/g, '')
      .replace(/\s*\|\s*/g, ', ');
    parts.push(text, block ? BREAK : ' ');
  }

  return (
    parts
      .join('')
      // Imagem some; link vira so o texto.
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      // Enfase e codigo em linha: fica o texto. Sublinhado so conta como enfase com fronteira de palavra (snake_case fica).
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/(^|\W)_(.+?)_(?=\W|$)/g, '$1$2')
      .replace(/`([^`]*)`/g, '$1')
      // Fim de ideia sem pontuacao vira ponto (pausa na fala); com pontuacao, so some a marca.
      .replace(AFTER_BREAK, '$1. ')
      .replaceAll(BREAK, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Quebra em pedacos de ate `maxLength` caracteres, sempre em fim de frase quando da. O Chrome corta uma fala longa de uma
 * vez (~15 s) e a deixa muda; falar em frases curtas, uma apos a outra, evita isso. Frase maior que o teto e cortada no
 * ultimo espaco, nunca no meio de uma palavra.
 */
export function splitSpeechChunks(text: string, maxLength = 200): string[] {
  const sentences = text.match(/[^.!?…]+(?:[.!?…]+|$)\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = '';
  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };

  for (const raw of sentences) {
    let sentence = raw;
    while (sentence.length > maxLength) {
      const cut = sentence.lastIndexOf(' ', maxLength);
      const at = cut > 0 ? cut : maxLength;
      flush();
      chunks.push(sentence.slice(0, at).trim());
      sentence = sentence.slice(at);
    }
    if (current.length + sentence.length > maxLength) flush();
    current += sentence;
  }
  flush();
  return chunks.filter(Boolean);
}
