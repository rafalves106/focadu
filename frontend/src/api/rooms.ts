import { BASE_URL, request } from './client';

// Fase 110: Salas práticas. Espelha backend/src/Focadu.Application/Rooms/Dtos.cs.

export type RoomKind = 'Week' | 'Tool' | 'Challenge';
export type RoomStatus = 'Locked' | 'Available' | 'InProgress' | 'Completed';
export type RoomTaskState = 'Locked' | 'Current' | 'AwaitingVoice' | 'Done';

export interface RoomSummary {
  id: string;
  slug: string;
  title: string;
  kind: RoomKind;
  weekNumber: number | null;
  difficulty: string;
  estimatedMinutes: number;
  summary: string;
  taskCount: number;
  tasksDone: number;
  status: RoomStatus;
  missingPrerequisites: string[];
  /** Sala da semana ainda trancada: abre quando o aluno chegar nesta semana. */
  opensWithWeek: number | null;
  /** Fase 111: sala da sessão (curso em sessões) ainda trancada - número do dia da sessão que a abre. */
  opensWithSession?: number | null;
  /** Fase 112: sessao de origem da sala de sessao, trancada ou nao ("S2", "Sala da Sessão 2"). */
  sessionNumber?: number | null;
  averageScore: number | null;
}

export interface RoomVoiceResult {
  score: number;
  transcript: string;
  improvementPoints: string | null;
  correctAnswer: string;
  at: string;
}

/** Fase 117: bloco de um anexo ou do cheat sheet (sala.json: tipo texto, opcoes, tabela ou codigo). */
export type RoomBlock =
  | { tipo: 'texto'; titulo?: string; texto: string }
  | { tipo: 'opcoes'; titulo?: string; itens: { chave: string; descricao: string }[] }
  | { tipo: 'tabela'; titulo?: string; colunas: string[]; linhas: string[][] }
  | { tipo: 'codigo'; titulo?: string; codigo: string; nota?: string };

/** Fase 117: documento da sala. Anexo: `tipo` ("Ordem de serviço"). Cheat sheet: `resumo` (uma frase sobre a ferramenta). */
export interface RoomDoc {
  nome: string;
  tipo?: string;
  resumo?: string;
  blocos: RoomBlock[];
}

export interface RoomTask {
  id: string;
  number: number;
  title: string;
  chainLabel: string | null;
  state: RoomTaskState;
  theory: string | null;
  question: string | null;
  answerFormat: string;
  hints: string[];
  voicePrompt: string | null;
  flagSolvedAt: string | null;
  voice: RoomVoiceResult | null;
  /** Fase 117: etiqueta do teste do guia ("WSTG-INFO-04") com o link da página dele. */
  testId?: string | null;
  testUrl?: string | null;
  /** Escada de dicas: `hints` traz só as já pedidas (`hintsUsed` de `hintCount`) na sala guiada. */
  hintCount?: number;
  hintsUsed?: number;
  /** O que a flag certa registra, e a linha curta do caderno de achados. Só depois de acertar. */
  finding?: string | null;
  findingNote?: string | null;
  solvedMinutes?: number | null;
  /** Falso na sala sem voz: a flag certa fecha a tarefa. */
  hasVoice?: boolean;
}

export interface RoomState {
  id: string;
  courseId: string;
  slug: string;
  title: string;
  kind: RoomKind;
  weekNumber: number | null;
  difficulty: string;
  estimatedMinutes: number;
  summary: string;
  scenario: string;
  machineLabel: string;
  environmentFolder: string;
  locked: boolean;
  missingPrerequisites: string[];
  opensWithWeek: number | null;
  /** Fase 111: sala da sessão (curso em sessões) ainda trancada - número do dia da sessão que a abre. */
  opensWithSession?: number | null;
  /** Fase 112: sessao de origem da sala de sessao, trancada ou nao ("S2", "Sala da Sessão 2"). */
  sessionNumber?: number | null;
  machineOn: boolean;
  startedAt: string | null;
  tasks: RoomTask[];
  /** Fase 116: `enabled` falso = sala sem fechamento por áudio; `completed` diz que terminou. */
  final: { unlocked: boolean; prompt: string | null; voice: RoomVoiceResult | null; enabled: boolean; completed: boolean };
  /** Fase 117: sala por capítulo (sem voz, dicas em escada, abas Anexos e Cheat sheet). */
  guided?: boolean;
  attachments?: RoomDoc[] | null;
  cheatSheet?: RoomDoc[] | null;
  /** Fase 118: dia pratico - as etapas da sala (uma por sessao). Ausente/nulo = sala sem etapas. */
  stages?: RoomStage[] | null;
}

/** Fase 118: uma etapa da sala: as tarefas dela (numeros, 1 a N) e quantas ja foram feitas. */
export interface RoomStage {
  number: number;
  title: string;
  taskNumbers: number[];
  tasksDone: number;
  done: boolean;
}

/** Avaliação por IA do áudio: transcrição + nota (mesmo teto do resumo falado). */
const VOICE_TIMEOUT_MS = 120_000;

function voiceForm(audio: Blob) {
  const form = new FormData();
  form.append('audio', audio, 'recording.webm');
  return form;
}

export const roomsApi = {
  list: (courseId: string) => request<RoomSummary[]>(`/api/courses/${courseId}/rooms`),
  get: (roomId: string) => request<RoomState>(`/api/rooms/${roomId}`),
  setMachine: (roomId: string, on: boolean) =>
    request<RoomState>(`/api/rooms/${roomId}/machine`, { method: 'PUT', body: JSON.stringify({ on }) }),
  submitFlag: (roomId: string, taskId: string, answer: string) =>
    request<{ correct: boolean; room: RoomState }>(`/api/rooms/${roomId}/tasks/${taskId}/flag`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    }),
  /** Fase 117: pede a próxima dica da escada (direção, ferramenta, sintaxe). */
  revealHint: (roomId: string, taskId: string) => request<RoomState>(`/api/rooms/${roomId}/tasks/${taskId}/hint`, { method: 'POST' }),
  submitTaskVoice: (roomId: string, taskId: string, audio: Blob) =>
    request<RoomState>(`/api/rooms/${roomId}/tasks/${taskId}/voice`, { method: 'POST', body: voiceForm(audio), timeoutMs: VOICE_TIMEOUT_MS }),
  submitTaskVoiceText: (roomId: string, taskId: string, text: string) =>
    request<RoomState>(`/api/rooms/${roomId}/tasks/${taskId}/voice-text`, { method: 'POST', body: JSON.stringify({ text }), timeoutMs: VOICE_TIMEOUT_MS }),
  submitFinalVoiceText: (roomId: string, text: string) =>
    request<RoomState>(`/api/rooms/${roomId}/final/voice-text`, { method: 'POST', body: JSON.stringify({ text }), timeoutMs: VOICE_TIMEOUT_MS }),
  submitFinalVoice: (roomId: string, audio: Blob) =>
    request<RoomState>(`/api/rooms/${roomId}/final/voice`, { method: 'POST', body: voiceForm(audio), timeoutMs: VOICE_TIMEOUT_MS }),
  /** Baixa o zip do ambiente (compose, Dockerfiles, iniciar.sh) pela sessão do cookie e salva no computador. */
  downloadEnvironment: async (roomId: string, fileName: string) => {
    const res = await fetch(`${BASE_URL}/api/rooms/${roomId}/environment`, { credentials: 'include' });
    if (!res.ok) throw new Error('Não deu pra baixar a sala. Tente de novo.');
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  },
};
