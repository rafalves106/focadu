import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import type { TutorProfileDto } from '../../api/types';
import type { SpeechReader } from '../../lib/useSpeechReader';
import { pauseSessionKeys } from '../../lib/useSessionKeys';
import { TUTOR_MAX_MESSAGE_LENGTH, useTutorChat } from '../../lib/useTutorChat';
import { useVoiceRecorder } from '../../lib/useVoiceRecorder';
import { Button } from '../ui/Button';

type TutorState = 'pronto' | 'lendo' | 'gravando' | 'transcrevendo' | 'pensando' | 'respondendo' | 'erro' | 'limite';

const STATE_LABEL: Record<TutorState, string> = {
  pronto: 'Pronto',
  lendo: 'Lendo em voz alta',
  gravando: 'Gravando',
  transcrevendo: 'Transcrevendo',
  pensando: 'Pensando',
  respondendo: 'Respondendo',
  erro: 'Erro',
  limite: 'Limite de uso',
};

// Verde = ativo, cinza = espera, vermelho so no erro, ambar no limite (sistema.md, regra de cores com um papel so).
const STATE_DOT: Record<TutorState, string> = {
  pronto: 'bg-muted',
  lendo: 'bg-accent',
  gravando: 'bg-accent',
  transcrevendo: 'bg-accent',
  pensando: 'bg-accent',
  respondendo: 'bg-accent',
  erro: 'bg-alert',
  limite: 'bg-project',
};

// Uma pergunta falada e curta: passar de 1 minuto quase sempre e o aluno esquecendo o microfone aberto.
const MAX_RECORD_SECONDS = 60;

function languageName(code: string) {
  try {
    return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function defaultGreeting(profile: TutorProfileDto) {
  return profile.language.toLowerCase().startsWith('en')
    ? `Hi! I'm ${profile.name}. I can read this text aloud or explain any part of it. What felt strange so far?`
    : `Oi! Eu sou ${profile.name}. Posso ler este texto em voz alta ou explicar qualquer trecho. O que ficou estranho até aqui?`;
}

/**
 * Fase 119 (Figma "Leitura com tutor (07/12)", página `153:2`): painel do tutor na etapa de leitura. Desktop e notebook: encaixado
 * ao lado do texto (400/456 de largura), sem véu, pra a leitura continuar visível. Celular: folha de baixo de 504 px por cima
 * da barra de ferramentas. A conversa é só a última fala do tutor e a última pergunta; nada fica salvo ("Nova conversa" zera).
 *
 * A fala do aluno vai pro Whisper (mesmo das Salas) e a transcrição cai no campo de texto: ele confere e só então envia. A voz
 * do tutor é a do navegador (`reader`), então ler o texto e falar as respostas não gastam token; só a conversa gasta, e só
 * quando o aluno manda uma pergunta.
 */
export function TutorPanel({
  profile,
  context,
  units,
  reader,
  onClose,
}: {
  profile: TutorProfileDto;
  /** Texto da leitura, mandado ao tutor como contexto da conversa. */
  context: string;
  /** Unidades da leitura (markdown) na ordem em que o tutor as lê em voz alta. */
  units: string[];
  reader: SpeechReader;
  onClose: () => void;
}) {
  const chat = useTutorChat(profile.courseId, context);
  const [draft, setDraft] = useState('');
  const [speakReplies, setSpeakReplies] = useState(true);
  const closedRef = useRef(false);

  const recorder = useVoiceRecorder(async (audio) => {
    // Fechou o painel gravando: a transcricao nao e mais pedida (nao gasta Whisper a toa).
    if (closedRef.current) return;
    const transcript = await api.tutorTranscribe(profile.courseId, audio);
    setDraft(transcript.text.slice(0, TUTOR_MAX_MESSAGE_LENGTH));
  }, MAX_RECORD_SECONDS);

  // Gaveta aberta: Esc fecha e os atalhos da sessao (1-N, Enter) param, como nas outras gavetas.
  useEffect(() => {
    closedRef.current = false;
    const resume = pauseSessionKeys();
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      closedRef.current = true;
      resume();
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const recording = recorder.phase === 'gravando';
  const transcribing = recorder.phase === 'enviando';
  const canRecord = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  function toggleRecord() {
    if (recording) {
      recorder.stop();
      return;
    }
    // Falar por cima da leitura atrapalha o microfone e a pergunta: a leitura pausa sozinha.
    if (reader.phase === 'lendo') reader.pause();
    chat.setFailure(null);
    void recorder.start();
  }

  async function submit() {
    if (!draft.trim() || chat.sending || recording || transcribing) return;
    if (reader.phase === 'lendo') reader.pause();
    const reply = await chat.send(draft);
    if (reply === null) return; // falhou: o texto fica no campo pra tentar de novo
    setDraft('');
    if (speakReplies && reader.supported) reader.speak(reply);
  }

  function newConversation() {
    reader.stop();
    chat.reset();
    setDraft('');
  }

  const failureText = chat.failure?.message ?? recorder.error;
  const state: TutorState =
    chat.failure?.kind === 'limite'
      ? 'limite'
      : failureText
        ? 'erro'
        : recording
          ? 'gravando'
          : transcribing
            ? 'transcrevendo'
            : chat.sending
              ? 'pensando'
              : reader.phase === 'lendo'
                ? reader.unit === null
                  ? 'respondendo'
                  : 'lendo'
                : 'pronto';

  const unitLabel = reader.unit !== null && reader.phase !== 'parado' ? `${reader.phase === 'pausado' ? 'Pausado' : 'Lendo'}: seção ${reader.unit + 1} de ${units.length}` : null;
  const hint = !canRecord ? 'Seu navegador não grava áudio. Escreva a pergunta.' : 'O que você falar vem pro campo antes de enviar.';

  return (
    <section
      aria-label={`Tutor ${profile.name}`}
      className="fixed inset-x-0 bottom-0 z-50 flex h-[504px] flex-col border-2 border-stroke-strong bg-surface pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:my-8 md:h-auto md:w-[400px] md:shrink-0 md:pb-0 md:shadow-[4px_4px_0_0_var(--color-stroke-strong)] min-[1440px]:w-[456px] lg:short:md:my-6"
    >
      <div className="flex shrink-0 items-center justify-between gap-4 border-b-2 border-stroke px-4 py-4 md:px-6">
        <p className="text-rotulo">
          <span className="text-accent">{profile.name}</span>
          <span className="text-muted"> · </span>
          <span className="text-secondary">{languageName(profile.language)}</span>
        </p>
        <button type="button" onClick={onClose} className="shrink-0 text-rotulo-sm text-secondary hover:text-primary">
          Fechar · Esc
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
        {reader.supported && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-rotulo-sm text-secondary">Ler em voz alta</p>
              {unitLabel && <p className="text-rotulo-sm text-accent">{unitLabel}</p>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button
                kind="secundario"
                className="px-2"
                disabled={reader.phase === 'lendo'}
                onClick={() => (reader.phase === 'pausado' ? reader.resume() : reader.play(units))}
              >
                Tocar
              </Button>
              <Button kind="secundario" className="px-2" disabled={reader.phase !== 'lendo'} onClick={reader.pause}>
                Pausar
              </Button>
              <Button kind="secundario" className="px-2" disabled={reader.phase === 'parado'} onClick={reader.stop}>
                Parar
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 border-2 border-stroke px-4 py-3" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="text-rotulo-sm text-secondary">{profile.name}</p>
            <p className="flex items-center gap-2 text-rotulo-sm text-secondary">
              <span aria-hidden="true" className={`size-2 ${STATE_DOT[state]}`} />
              {STATE_LABEL[state]}
            </p>
          </div>
          {/* Telas baixas (notebook): a fala encolhe pra 3 linhas pra o painel caber sem rolar; a voz le tudo (decisao do dono). */}
          <p className="font-pixel text-xl leading-tight text-primary lg:short:line-clamp-3" title={chat.lastReply ?? undefined}>
            {chat.lastReply ?? profile.greeting ?? defaultGreeting(profile)}
          </p>
          {chat.lastQuestion && <p className="line-clamp-2 text-pequeno text-secondary">Você: {chat.lastQuestion}</p>}
        </div>

        <div className="flex items-center gap-4">
          <Button className="px-4" disabled={!canRecord || transcribing || chat.sending} onClick={toggleRecord}>
            {recording ? `Parar ${recorder.seconds}s` : 'Gravar'}
          </Button>
          <p className={`text-pequeno ${chat.failure?.kind === 'limite' ? 'text-project' : failureText ? 'text-alert' : 'text-muted'}`}>{failureText ?? hint}</p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value.slice(0, TUTOR_MAX_MESSAGE_LENGTH))}
              onKeyDown={(event) => {
                // Enter envia; Shift+Enter quebra a linha. Nunca durante a composicao (acento/IME).
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void submit();
                }
              }}
              rows={2}
              maxLength={TUTOR_MAX_MESSAGE_LENGTH}
              placeholder="Ou escreva sua pergunta"
              aria-label="Sua pergunta ao tutor"
              disabled={recording || transcribing}
              className="min-h-12 min-w-0 flex-1 resize-none border-2 border-stroke-strong bg-surface px-4 py-3 text-corpo text-primary outline-none placeholder:text-muted focus:border-accent disabled:border-stroke disabled:text-muted"
            />
            <Button kind="secundario" className="px-4" disabled={!draft.trim() || chat.sending || recording || transcribing} onClick={() => void submit()}>
              Enviar
            </Button>
          </div>
          <p className="self-end text-pequeno text-muted">
            {draft.length}/{TUTOR_MAX_MESSAGE_LENGTH}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={newConversation} className="text-rotulo-sm text-accent hover:text-accent-hover">
            Nova conversa
          </button>
          {reader.supported && (
            <button
              type="button"
              aria-pressed={speakReplies}
              onClick={() => {
                if (speakReplies && reader.unit === null) reader.stop();
                setSpeakReplies((value) => !value);
              }}
              className="text-rotulo-sm text-secondary hover:text-primary"
            >
              Ouvir respostas: {speakReplies ? 'sim' : 'não'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
