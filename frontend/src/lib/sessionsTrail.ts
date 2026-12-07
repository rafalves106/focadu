import { DailyStatus, type CourseDetailDto, type DailyStatusSummaryDto, type MonthlyOverviewDto, type WeeklyOverviewDto } from '../api/types';
import { pendingReinforcementOf, primaryDays } from './focadaMapLines';
import { unitName, unitShort } from './sessionCount';
import { courseDays, roomMarkOf, type DayNodeState, type PathNode } from './weekPath';

/**
 * Trilha do curso em sessões por capítulo (Figma "Proposta · Trilha por capítulos · dia de 3 sessões", página
 * Redesign v1 - Telas). O capítulo é o módulo do curso (`monthlies`); o dia é o grupo de `sessionsPerDay` sessões, e a
 * sessão N cai no dia ⌈N / sessionsPerDay⌉ (mesma conta do servidor: a cota é por dia, ver SessionRules). A semana
 * deixa de aparecer: ela continua existindo nos dados, mas só como pacote de sessões.
 */

/** Uma sessão no cartão do dia. `inChapter` é falso quando o dia atravessa a fronteira entre dois capítulos. */
export interface SessionCell {
  day: DailyStatusSummaryDto;
  week: WeeklyOverviewDto;
  inChapter: boolean;
}

/** Um dia de estudo: até `sessionsPerDay` sessões consecutivas. */
export interface StudyDay {
  /** Número do dia, ⌈sessão / sessionsPerDay⌉. */
  index: number;
  sessions: SessionCell[];
}

/** Reforço ainda não concluído. `open`: já aberto (nasceu em dia anterior ou está em andamento), então bloqueia sessão nova. */
export interface PendingReinforcement {
  origin: DailyStatusSummaryDto;
  reinforcement: DailyStatusSummaryDto;
  open: boolean;
}

/** "AAAA-MM-DD" de hoje na hora local: o servidor decide "o dia" pelo relógio local (IClock.Today usa DateTime.Now). */
function localToday(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/**
 * Os reforços pendentes do curso, o mais antigo primeiro (mesma ordem de SessionRules.OpenPendingReinforcement). O
 * reforço nasce com a data do dia em que a sessão de origem disparou e abre no dia seguinte (SessionRules.IsReinforcementOpen);
 * aberto, ele vem antes de qualquer sessão nova.
 */
export function pendingReinforcements(course: CourseDetailDto, now: Date = new Date()): PendingReinforcement[] {
  const today = localToday(now);
  const found: PendingReinforcement[] = [];
  for (const week of course.monthlies.flatMap((m) => m.weeklies)) {
    for (const origin of primaryDays(week)) {
      const reinforcement = pendingReinforcementOf(week, origin);
      if (!reinforcement) continue;
      const open = reinforcement.status === DailyStatus.InProgress || reinforcement.date.slice(0, 10) < today;
      found.push({ origin, reinforcement, open });
    }
  }
  return found.sort((a, b) => a.reinforcement.date.localeCompare(b.reinforcement.date) || a.reinforcement.dayNumber - b.reinforcement.dayNumber);
}

/** Todas as sessões (sem reforço) de um capítulo, em ordem. */
export function chapterSessions(chapter: MonthlyOverviewDto): DailyStatusSummaryDto[] {
  return chapter.weeklies.flatMap((w) => primaryDays(w)).sort((a, b) => a.dayNumber - b.dayNumber);
}

/** Os dias de estudo que tocam o capítulo. Um dia que atravessa a fronteira traz as sessões do capítulo vizinho, marcadas `inChapter: false`. */
export function chapterStudyDays(course: CourseDetailDto, chapter: MonthlyOverviewDto, perDay: number): StudyDay[] {
  const mine = new Set(chapterSessions(chapter).map((d) => d.id));
  const byIndex = new Map<number, SessionCell[]>();
  for (const { week, day } of courseDays(course)) {
    const index = Math.ceil(day.dayNumber / perDay);
    const cells = byIndex.get(index) ?? [];
    cells.push({ day, week, inChapter: mine.has(day.id) });
    byIndex.set(index, cells);
  }
  return [...byIndex.entries()]
    .filter(([, cells]) => cells.some((c) => c.inChapter))
    .sort(([a], [b]) => a - b)
    .map(([index, sessions]) => ({ index, sessions }));
}

/** Dias do curso: o total e os que já têm todas as sessões feitas ("Dias 6/44"). */
export function studyDayCounts(course: CourseDetailDto, perDay: number): { done: number; total: number } {
  const byIndex = new Map<number, DailyStatusSummaryDto[]>();
  for (const { day } of courseDays(course)) {
    const index = Math.ceil(day.dayNumber / perDay);
    byIndex.set(index, [...(byIndex.get(index) ?? []), day]);
  }
  const groups = [...byIndex.values()];
  return { done: groups.filter((g) => g.every((d) => d.status === DailyStatus.Completed)).length, total: groups.length };
}

const STATE_TEXT: Record<DayNodeState, string> = {
  trancado: 'trancado',
  disponivel: 'abre amanhã',
  atual: 'hoje',
  feito: 'feito',
  'feito-reforco': 'feito, reforço pendente',
  code: 'code comigo, trancado',
  'castelo-trancado': 'trancado',
  'castelo-aberto': 'aberto',
};

/** O que segura a próxima sessão neste momento: o reforço aberto, a sala da anterior ou a cota de hoje. */
export interface SessionGate {
  doneToday: boolean;
  roomPending: boolean;
  reinforcementOpen: boolean;
}

/**
 * O nó da sessão no cartão do dia. Igual ao `weekPathNodes` do curso em sessões, com uma diferença: reforço aberto
 * também tranca a próxima (regra `reforco_pendente` do servidor, que vem antes da sala e da cota).
 */
export function sessionNode(cell: SessionCell, gate: SessionGate): PathNode {
  const { day, week } = cell;
  let state: DayNodeState;
  if (day.status === DailyStatus.Completed) state = pendingReinforcementOf(week, day) ? 'feito-reforco' : 'feito';
  else if (day.status === DailyStatus.InProgress) state = 'atual';
  else if (day.isNext && !week.isLocked) state = gate.reinforcementOpen || gate.roomPending || gate.doneToday ? 'trancado' : 'atual';
  else state = 'trancado';
  const open = state === 'feito' || state === 'feito-reforco' || state === 'atual';
  const room = roomMarkOf(day.sessionRoom);
  return {
    key: day.id,
    state,
    label: unitShort(true, day.dayNumber),
    dayNumber: day.dayNumber,
    title: `${unitName(true, day.dayNumber)}${day.title ? `, ${day.title}` : ''}: ${STATE_TEXT[state]}${room ? `; sala ${room}` : ''}${day.roomStage ? `; dia prático, etapa ${day.roomStage.number} da sala` : ''}`,
    to: open ? `/hoje?daily=${day.id}` : null,
    room,
  };
}
