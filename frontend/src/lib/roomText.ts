import type { RoomState, RoomSummary, RoomTask } from '../api/rooms';

// Fase 110: textos e contas das telas de Sala (Figma "Salas práticas (proposta)", página 68:2).

export function kindMeta(room: Pick<RoomSummary, 'kind' | 'weekNumber' | 'difficulty' | 'estimatedMinutes' | 'sessionNumber'>): string {
  const kind =
    room.sessionNumber != null
      ? `Sala da Sessão ${room.sessionNumber}`
      : room.kind === 'Week' ? `Semana ${room.weekNumber}` : room.kind === 'Tool' ? 'Ferramenta' : 'Desafio';
  return `${kind} · ${room.difficulty} · ${duration(room.estimatedMinutes)}`;
}

export function roomSubtitle(room: RoomState): string {
  const kind =
    room.sessionNumber != null
      ? `Sala da Sessão ${room.sessionNumber}`
      : room.kind === 'Week' ? `Sala da semana ${room.weekNumber}` : room.kind === 'Tool' ? 'Sala de ferramenta' : 'Sala-desafio';
  return `${kind} · ${room.difficulty} · ${duration(room.estimatedMinutes)}`;
}

/** Por que a sala está trancada: a sessão dela ainda não foi feita (Fase 111), a semana ainda não chegou ou faltam salas antes. */
export function lockedText(room: { opensWithWeek: number | null; opensWithSession?: number | null; missingPrerequisites: string[] }): string {
  if (room.opensWithSession != null) return `Abre quando você concluir a Sessão ${room.opensWithSession}`;
  if (room.opensWithWeek !== null) return `Abre com a Semana ${room.opensWithWeek}`;
  return `Abre depois de ${room.missingPrerequisites.join(' e ')}`;
}

export function duration(minutes: number): string {
  return minutes >= 90 ? `uns ${Math.round(minutes / 60)} h` : `uns ${minutes} min`;
}

/** Nome da unidade: "Tarefa" ou, na sala-desafio, "Elo". */
export function unit(room: Pick<RoomState, 'kind'>): string {
  return room.kind === 'Challenge' ? 'Elo' : 'Tarefa';
}

/** Minutos gastos numa tarefa: do áudio anterior (ou do começo da sala) até o áudio dela; na sala sem voz, até a flag certa. */
export function taskMinutes(room: RoomState, task: RoomTask): number | null {
  if (task.solvedMinutes != null) return task.solvedMinutes;
  if (!task.voice) return null;
  const previous = room.tasks.find((t) => t.number === task.number - 1)?.voice?.at ?? room.startedAt;
  if (!previous) return null;
  return Math.max(1, Math.round((Date.parse(task.voice.at) - Date.parse(previous)) / 60000));
}

export function roomMinutes(room: RoomState): number {
  if (!room.startedAt) return 0;
  const last = room.final.voice?.at ?? room.tasks.map((t) => t.voice?.at ?? (t.hasVoice === false ? t.flagSolvedAt : null)).filter(Boolean).at(-1) ?? new Date().toISOString();
  return Math.max(1, Math.round((Date.parse(last!) - Date.parse(room.startedAt)) / 60000));
}

export function doneTasks(room: RoomState): RoomTask[] {
  return room.tasks.filter((t) => t.state === 'Done');
}

export function scoresText(room: RoomState): string {
  const scores = doneTasks(room).flatMap((t) => (t.voice ? [t.voice.score] : []));
  if (scores.length === 0) return 'nenhuma nota ainda';
  if (scores.length <= 3) return `notas ${scores.slice(0, -1).join(', ')}${scores.length > 1 ? ' e ' : ''}${scores.at(-1)}`;
  return `notas de ${Math.min(...scores)} a ${Math.max(...scores)}`;
}

export function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export type StartSystem = 'unix' | 'windows';

/** Sistema do aluno, pra mostrar os comandos certos da sala (o aluno ainda pode trocar na tela). */
export function detectStartSystem(): StartSystem {
  if (typeof navigator === 'undefined') return 'unix';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? nav.platform ?? '';
  return /win/i.test(platform) || /windows/i.test(nav.userAgent) ? 'windows' : 'unix';
}

/**
 * Comandos pra subir a sala depois de baixar o zip. No Windows (PowerShell): o zip vai pra pasta Downloads, o
 * Expand-Archive descompacta e o iniciar.ps1 roda com -ExecutionPolicy Bypass (o padrão do Windows bloqueia script
 * baixado da internet).
 */
export function startCommands(room: Pick<RoomState, 'environmentFolder'>, system: StartSystem = 'unix'): string[] {
  const folder = room.environmentFolder;
  if (system === 'windows') {
    return [
      'cd $HOME\\Downloads',
      `Expand-Archive ${folder}.zip -DestinationPath . -Force`,
      `cd ${folder}`,
      'powershell -ExecutionPolicy Bypass -File .\\iniciar.ps1',
    ];
  }
  return [`unzip ${folder}.zip`, `cd ${folder}`, './iniciar.sh'];
}

/** Fase 117: dicas pedidas na sala inteira. */
export function hintsUsedTotal(room: RoomState): number {
  return room.tasks.reduce((sum, t) => sum + (t.hintsUsed ?? 0), 0);
}

/** "sem dica", "1 dica", "2 dicas". */
export function hintsText(used: number): string {
  return used === 0 ? 'sem dica' : used === 1 ? '1 dica' : `${used} dicas`;
}

/** Nome do degrau da escada de dicas: com 3 dicas, direção, ferramenta e sintaxe; senão, "Dica N". */
export function hintStepLabel(index: number, count: number): string {
  const names = ['Direção', 'Ferramenta', 'Sintaxe'];
  return count === 3 ? `Dica ${index + 1} · ${names[index]}` : `Dica ${index + 1}`;
}
