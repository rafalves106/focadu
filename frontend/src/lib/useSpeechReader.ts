import { useCallback, useEffect, useRef, useState } from 'react';
import { splitSpeechChunks, toSpeechText } from './speechText';

export type SpeechPhase = 'parado' | 'lendo' | 'pausado';

export interface SpeechReader {
  /** Falso quando o navegador nao tem sintese de voz: o painel esconde "Ler em voz alta" e segue so em texto. */
  supported: boolean;
  phase: SpeechPhase;
  /** Indice da unidade da leitura sendo lida (null: nada, ou uma fala avulsa como a resposta do tutor). */
  unit: number | null;
  /** Le as unidades (markdown) em ordem, a partir de `from`. Troca qualquer fala em andamento. */
  play: (units: string[], from?: number) => void;
  /** Fala um texto avulso (resposta do tutor), no lugar do que estiver sendo falado. */
  speak: (text: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

interface QueueItem {
  unit: number | null;
  text: string;
}

// Neural (Edge: "Microsoft Francisca Online (Natural)") soa bem melhor que as demais; a "Google" do Chrome e a segunda melhor;
// as vozes locais do Windows ("Microsoft Maria - Portuguese") sao as mais roboticas, entao so entram se nao houver outra.
const NEURAL_VOICE = /natural|neural|online/i;
const GOOGLE_VOICE = /google/i;
const LOCAL_ROBOTIC_VOICE = /microsoft .* - |espeak/i;

function voiceRank(voice: SpeechSynthesisVoice): number {
  if (NEURAL_VOICE.test(voice.name)) return 0;
  if (GOOGLE_VOICE.test(voice.name)) return 1;
  if (LOCAL_ROBOTIC_VOICE.test(voice.name)) return 3;
  return 2;
}

// Um pouco abaixo do normal: a fala sintetizada soa apressada e dura na velocidade 1.
const SPEECH_RATE = 0.94;

/** Voz do navegador pro idioma: a do idioma exato, senao qualquer do mesmo idioma-base; entre elas, a menos robotica (`voiceRank`). */
function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  const base = lang.slice(0, 2).toLowerCase();
  const sameBase = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const exact = sameBase.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  const pool = exact.length > 0 ? exact : sameBase;
  return [...pool].sort((a, b) => voiceRank(a) - voiceRank(b))[0] ?? null;
}

/**
 * Fase 119 (tutor de leitura): le texto em voz alta com a voz do proprio navegador (`speechSynthesis`) - sem Groq e sem
 * token, so roda quando o aluno pede. Uma fila de frases curtas (o Chrome deixa de falar quando uma fala dura mais de
 * ~15 s), uma por vez; `run` invalida os callbacks de uma fila antiga quando outra comeca ou o aluno para. Fala e leitura
 * dividem o mesmo sintetizador: falar a resposta do tutor interrompe a leitura, nunca as duas ao mesmo tempo.
 *
 * Hook em arquivo proprio (mesma razao de useVoiceRecorder): co-exportar hook e componente quebra o fast refresh.
 */
export function useSpeechReader(lang: string): SpeechReader {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [phase, setPhase] = useState<SpeechPhase>('parado');
  const [unit, setUnit] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const queueRef = useRef<QueueItem[]>([]);
  const runRef = useRef(0);
  const currentRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voicesRef = useRef(voices);
  const langRef = useRef(lang);
  // A fila e recursiva (cada frase chama a proxima): a referencia evita o callback capturar a si mesmo ao ser criado.
  const speakNextRef = useRef<(position: number, run: number) => void>(() => {});
  useEffect(() => {
    voicesRef.current = voices;
    langRef.current = lang;
  }, [voices, lang]);

  // As vozes chegam depois da 1a leitura em varios navegadores: `voiceschanged` avisa.
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const load = () => setVoices(synth.getVoices());
    load();
    synth.addEventListener('voiceschanged', load);
    return () => synth.removeEventListener('voiceschanged', load);
  }, [supported]);

  const finish = useCallback(() => {
    setPhase('parado');
    setUnit(null);
  }, []);

  const speakAt = useCallback(
    (position: number, run: number) => {
      if (run !== runRef.current) return;
      const item = queueRef.current[position];
      if (!item) {
        finish();
        return;
      }
      setUnit(item.unit);
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = langRef.current;
      utterance.rate = SPEECH_RATE;
      const voice = pickVoice(voicesRef.current, langRef.current);
      if (voice) utterance.voice = voice;
      // O Chrome pode coletar uma fala sem referencia viva e nunca disparar `onend` (a fila travaria): a ref segura a atual.
      currentRef.current = utterance;
      utterance.onend = () => speakNextRef.current(position + 1, run);
      utterance.onerror = (event) => {
        // "interrupted"/"canceled" sao o nosso proprio cancel() (parar, trocar de fala): quem cancelou ja cuidou do estado.
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        if (run === runRef.current) finish();
      };
      window.speechSynthesis.speak(utterance);
    },
    [finish],
  );

  useEffect(() => {
    speakNextRef.current = speakAt;
  }, [speakAt]);

  const start = useCallback(
    (items: QueueItem[]) => {
      if (!supported) return;
      runRef.current += 1;
      window.speechSynthesis.cancel();
      // Chrome: cancelar com o sintetizador pausado o deixa pausado, e a fala nova (ex.: a resposta do tutor depois de a leitura
      // pausar sozinha pra gravar) ficaria muda com a fase "lendo". Retomar logo depois do cancel desfaz isso.
      window.speechSynthesis.resume();
      queueRef.current = items;
      if (items.length === 0) {
        finish();
        return;
      }
      setPhase('lendo');
      speakAt(0, runRef.current);
    },
    [supported, speakAt, finish],
  );

  const play = useCallback(
    (units: string[], from = 0) => {
      const items: QueueItem[] = [];
      units.forEach((markdown, index) => {
        if (index < from) return;
        for (const text of splitSpeechChunks(toSpeechText(markdown))) items.push({ unit: index, text });
      });
      start(items);
    },
    [start],
  );

  const speak = useCallback(
    (text: string) => {
      start(splitSpeechChunks(toSpeechText(text)).map((chunk) => ({ unit: null, text: chunk })));
    },
    [start],
  );

  const pause = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.pause();
    setPhase((current) => (current === 'lendo' ? 'pausado' : current));
  }, [supported]);

  const resume = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.resume();
    setPhase((current) => (current === 'pausado' ? 'lendo' : current));
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    runRef.current += 1;
    window.speechSynthesis.cancel();
    finish();
  }, [supported, finish]);

  // Sair da tela (ou do painel) nunca deixa a voz falando sozinha.
  useEffect(
    () => () => {
      if (!supported) return;
      runRef.current += 1;
      window.speechSynthesis.cancel();
    },
    [supported],
  );

  return { supported, phase, unit, play, speak, pause, resume, stop };
}
