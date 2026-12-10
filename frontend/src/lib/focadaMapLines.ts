import { DailyStatus, StudyFormat, WeeklyProjectStatus, type CourseDetailDto, type DailyStatusSummaryDto, type WeeklyDetailDto, type WeeklyOverviewDto } from '../api/types';
import type { FocadaLine } from './focadaLines';

/**
 * Falas da Focada na Trilha (Fase 65, aprovadas em 23/09/2026; vocabulario do redesign v1 na Fase 109:
 * Dia, Projeto da semana, code comigo, sem "mapa", "nevoa" nem "ponte"). Voz:
 * secret/curadoria/GUIA-DE-VOZ-FOCADA.md. Ao abrir a trilha ela diz UMA fala: vale a primeira
 * situacao verdadeira na ordem de `buildFocadaMapLine`. Molde v1: todo curso usa estas falas padrao.
 */
export type FocadaMapLineKey =
  | 'cursoConcluido'
  | 'reforcoPendente'
  | 'projetoLiberado'
  | 'projetoEntregue'
  | 'dailyEmAndamento'
  | 'diaFeitoHoje'
  | 'primeiraVez'
  | 'novoMes'
  | 'novaSemana'
  | 'ultimoDiaAntesDoCastelo'
  | 'publicacaoPendente'
  | 'padrao';

export const DEFAULT_MAP_LINES: Record<FocadaMapLineKey, string> = {
  cursoConcluido: 'Todos os dias e projetos do curso feitos, agente. Eu diria que estou surpresa, mas vi cada commit.',
  reforcoPendente: 'Tem um reforço do Dia {dia} esperando, agente. Ele não some se você fingir que não viu.',
  projetoLiberado: 'Os dias da Semana {semana} estão feitos. O castelo abriu: a próxima semana espera o projeto.',
  projetoEntregue: 'Projeto da Semana {semana} entregue. A avaliação está lendo seu código; eu também.',
  dailyEmAndamento: 'Você deixou o Dia {dia} pela metade, agente. Termine antes que eu comece a cobrar juros.',
  diaFeitoHoje: 'Dia {dia} feito. Por hoje acabou, agente: o próximo abre amanhã. Descansar também é treino.',
  primeiraVez: 'Cada linha é uma semana e termina num castelo: o Projeto da semana. Eu fico parada no seu próximo dia.',
  novoMes: 'Módulo {mes}: {tituloMes}. Terreno novo, agente. Um dia por vez.',
  novaSemana: 'Semana {semana} aberta. O castelo anterior caiu; o Dia {dia} te espera.',
  ultimoDiaAntesDoCastelo: 'Falta o code comigo pro castelo da Semana {semana}, agente. Depois dele, é projeto de verdade.',
  publicacaoPendente: 'Castelo derrubado, agente! Publique a semana no LinkedIn e a Semana {proxima} abre.',
  padrao: 'Próxima parada: Dia {dia}. Faltam {faltam} dias pro castelo da Semana {semana}.',
};

/**
 * Fase 83: curso sem Projeto Semanal (pre-requisito): a semana fecha no code comigo em vez de guardar um
 * projeto. Troca so as falas que falavam de projeto.
 */
export const PRACTICE_ONLY_MAP_LINES: Partial<Record<FocadaMapLineKey, string>> = {
  cursoConcluido: 'Todas as semanas fechadas, agente. O terminal agora é seu, e o Web Security vai cobrar cada comando.',
  primeiraVez: 'Cada linha é uma semana e fecha no code comigo. Eu fico parada no seu próximo dia.',
  ultimoDiaAntesDoCastelo: 'Falta o code comigo pra fechar a Semana {semana}, agente. Fechou ele, a semana fecha junto.',
};

/** Dias "de verdade" da semana (sem os de reforco, que nao tem ponto no mapa), em ordem. */
/**
 * Fase 111: a cota de hoje do curso foi gasta - 1 Dia no formato Daily, `sessionsPerDay` sessões no formato Sessions.
 * Antes disso, num curso em sessões, a trilha não diz "por hoje acabou".
 */
export function courseQuotaReachedToday(course: CourseDetailDto): boolean {
  if (course.studyFormat === StudyFormat.Lessons) return false;
  const done = course.monthlies.flatMap((m) => m.weeklies).flatMap((w) => primaryDays(w)).filter((d) => d.completedToday).length;
  const perDay = course.studyFormat === StudyFormat.Sessions ? (course.sessionsPerDay ?? 1) : 1;
  return done >= perDay;
}

export function primaryDays(week: WeeklyOverviewDto): DailyStatusSummaryDto[] {
  return week.days.filter((d) => !d.isReinforcement).sort((a, b) => a.dayNumber - b.dayNumber);
}

export function isWeekDailiesDone(week: WeeklyOverviewDto): boolean {
  const days = primaryDays(week);
  return days.length > 0 && days.every((d) => d.status === DailyStatus.Completed);
}

/**
 * Fase 106: semana com os dias feitos esperando o castelo fechar - projeto nao avaliado ou, depois dele, publicacao
 * do modulo nao validada. Enquanto isso o aluno "esta" no castelo, nao na ponte (o proximo dia da sequencia e o da
 * semana seguinte, que segue trancada).
 */
export function isWeekClosurePending(week: WeeklyOverviewDto): boolean {
  if (week.isPracticeOnly || !isWeekDailiesDone(week)) return false;
  return week.projectStatus !== WeeklyProjectStatus.Evaluated || week.requiresPublicationToUnlock;
}

export type CourseStop = { week: WeeklyOverviewDto; day: DailyStatusSummaryDto } | { week: WeeklyOverviewDto; day: null };

/**
 * Fase 106: onde o aluno esta no curso - a Daily em andamento, o castelo de uma semana que ainda nao fechou (dias
 * feitos) ou o proximo dia de uma semana destrancada. Mesma ordem pra trilha, start e card de missao.
 */
export function currentStop(course: CourseDetailDto): CourseStop | null {
  const weeks = course.monthlies.flatMap((m) => m.weeklies).sort((a, b) => a.number - b.number);
  for (const week of weeks) {
    const inProgress = primaryDays(week).find((d) => d.status === DailyStatus.InProgress);
    if (inProgress) return { week, day: inProgress };
  }
  for (const week of weeks) {
    if (isWeekClosurePending(week)) return { week, day: null };
    if (week.isLocked) return null;
    const next = primaryDays(week).find((d) => d.isNext);
    if (next) return { week, day: next };
  }
  return null;
}

/** Reforco ainda nao concluido gerado a partir deste dia (o reforco mora na mesma semana). */
export function pendingReinforcementOf(week: WeeklyOverviewDto, day: DailyStatusSummaryDto): DailyStatusSummaryDto | null {
  if (!day.reinforcementDailyId) return null;
  const reinforcement = week.days.find((d) => d.id === day.reinforcementDailyId);
  return reinforcement && reinforcement.status !== DailyStatus.Completed ? reinforcement : null;
}

function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/**
 * A fala do mapa pro estado atual do agente, ou null quando nenhuma situacao se aplica (sem proxima
 * daily). `monthTitles`: titulo de cada mes com acento (mapa.json), por numero do Monthly.
 * `courseLines`: falas trocadas pelo curso (falas.json), por chave.
 */
export function buildFocadaMapLine(
  course: CourseDetailDto,
  monthTitles: Map<number, string>,
  courseLines: Partial<Record<FocadaMapLineKey, string>> = {},
): FocadaLine | null {
  const weeks = course.monthlies.flatMap((m) => m.weeklies).sort((a, b) => a.number - b.number);
  if (weeks.length === 0) return null;
  const practiceOnly = weeks.every((w) => w.isPracticeOnly);
  const line = (key: FocadaMapLineKey, values: Record<string, string | number> = {}, expression: FocadaLine['expression'] = 'neutra'): FocadaLine => ({
    text: fill(courseLines[key] ?? (practiceOnly ? PRACTICE_ONLY_MAP_LINES[key] : undefined) ?? DEFAULT_MAP_LINES[key], values),
    expression,
  });

  const lastWeek = weeks[weeks.length - 1];
  if (lastWeek.projectStatus === WeeklyProjectStatus.Evaluated || (lastWeek.isPracticeOnly && lastWeek.isClosed)) {
    return line('cursoConcluido', {}, 'comemorando');
  }

  for (const week of weeks) {
    for (const day of primaryDays(week)) {
      if (pendingReinforcementOf(week, day)) return line('reforcoPendente', { dia: day.dayNumber });
    }
  }

  const publicar = weeks.find((w) => w.requiresPublicationToUnlock);
  if (publicar) return line('publicacaoPendente', { proxima: publicar.number + 1 }, 'comemorando');

  const liberado = weeks.find(
    (w) => !w.isPracticeOnly && isWeekDailiesDone(w) && w.projectStatus !== WeeklyProjectStatus.Submitted && w.projectStatus !== WeeklyProjectStatus.Evaluated,
  );
  if (liberado) return line('projetoLiberado', { semana: liberado.number });

  const entregue = weeks.find((w) => w.projectStatus === WeeklyProjectStatus.Submitted);
  if (entregue) return line('projetoEntregue', { semana: entregue.number });

  const allDays = weeks.flatMap((w) => primaryDays(w).map((d) => ({ week: w, day: d })));
  const inProgress = allDays.find(({ day }) => day.status === DailyStatus.InProgress);
  if (inProgress) return line('dailyEmAndamento', { dia: inProgress.day.dayNumber });

  const doneToday = courseQuotaReachedToday(course) ? allDays.filter(({ day }) => day.completedToday).at(-1) : undefined;
  if (doneToday) return line('diaFeitoHoje', { dia: doneToday.day.dayNumber }, 'comemorando');

  if (!allDays.some(({ day }) => day.status === DailyStatus.Completed)) return line('primeiraVez');

  const next = allDays.find(({ day }) => day.isNext);
  if (!next) return null;
  const weekDays = primaryDays(next.week);
  const monthly = course.monthlies.find((m) => m.weeklies.some((w) => w.id === next.week.id));
  const firstOfMonth = monthly ? Math.min(...monthly.weeklies.flatMap((w) => primaryDays(w).map((d) => d.dayNumber))) : NaN;

  if (monthly && next.day.dayNumber === firstOfMonth) {
    return line('novoMes', { mes: monthly.number, tituloMes: monthTitles.get(monthly.number) ?? monthly.title });
  }
  if (next.day.id === weekDays[0]?.id) return line('novaSemana', { semana: next.week.number, dia: next.day.dayNumber });
  if (next.day.id === weekDays[weekDays.length - 1]?.id) return line('ultimoDiaAntesDoCastelo', { semana: next.week.number });

  const faltam = weekDays.filter((d) => d.status !== DailyStatus.Completed).length;
  return line('padrao', { dia: next.day.dayNumber, faltam, semana: next.week.number });
}

/**
 * Falas da Focada na visao da semana (Figma "Visao da semana — v2", aprovada em 26/09/2026): as do mapa
 * olhando so esta semana, mais tres que o mapa nao tem - publicacao do modulo pendente, semana fechada e
 * semana ainda trancada. `overview` e a mesma semana vista pelo curso (traz o reforco de cada dia e o
 * "concluida hoje"); sem ele, essas duas situacoes ficam de fora.
 */
export const WEEK_LINES = {
  publicacaoPendente: DEFAULT_MAP_LINES.publicacaoPendente,
  semanaFechada: 'Semana {semana} fechada com {nota} no projeto. Pode rever o que quiser, agente: nada tranca de novo.',
  semanaTrancada: 'Essa semana ainda está trancada, agente. Ela abre quando a anterior fechar.',
  // Fase 83: semana sem Projeto Semanal.
  semanaFechadaSemProjeto: 'Semana {semana} fechada, agente. Sem projeto nem publicação: a Semana {proxima} já te espera.',
  cursoFechadoSemProjeto: PRACTICE_ONLY_MAP_LINES.cursoConcluido as string,
  emAndamentoSemProjeto: 'Você parou no Dia {dia}, agente. A semana fecha com o code comigo, e a Semana {proxima} vem junto.',
  pontePendenteSemProjeto: PRACTICE_ONLY_MAP_LINES.ultimoDiaAntesDoCastelo as string,
} as const;

export function buildFocadaWeekLine(weekly: WeeklyDetailDto, overview: WeeklyOverviewDto | null, hasNextWeek = true): FocadaLine {
  const days = weekly.dailies.filter((d) => !d.isReinforcement).sort((a, b) => a.dayNumber - b.dayNumber);
  const project = weekly.project;
  const line = (text: string, values: Record<string, string | number> = {}, expression: FocadaLine['expression'] = 'neutra'): FocadaLine => ({
    text: fill(text, values),
    expression,
  });

  if (weekly.requiresPublicationToUnlock) return line(WEEK_LINES.publicacaoPendente, { proxima: weekly.number + 1 }, 'comemorando');
  if (weekly.isPracticeOnly) return buildPracticeOnlyWeekLine(weekly, overview, days, line, hasNextWeek);
  if (project?.status === WeeklyProjectStatus.Evaluated) {
    return line(WEEK_LINES.semanaFechada, { semana: weekly.number, nota: project.score ?? '-' }, 'comemorando');
  }
  if (overview?.isLocked) return line(WEEK_LINES.semanaTrancada);

  if (overview) {
    const withReinforcement = primaryDays(overview).find((d) => pendingReinforcementOf(overview, d));
    if (withReinforcement) return line(DEFAULT_MAP_LINES.reforcoPendente, { dia: withReinforcement.dayNumber });
  }
  if (project?.status === WeeklyProjectStatus.Submitted) return line(DEFAULT_MAP_LINES.projetoEntregue, { semana: weekly.number });
  if (days.length > 0 && days.every((d) => d.status === DailyStatus.Completed)) return line(DEFAULT_MAP_LINES.projetoLiberado, { semana: weekly.number });

  const inProgress = days.find((d) => d.status === DailyStatus.InProgress);
  if (inProgress) return line(DEFAULT_MAP_LINES.dailyEmAndamento, { dia: inProgress.dayNumber });
  const doneToday = overview && primaryDays(overview).find((d) => d.completedToday);
  if (doneToday) return line(DEFAULT_MAP_LINES.diaFeitoHoje, { dia: doneToday.dayNumber }, 'comemorando');

  const next = days.find((d) => d.isNext);
  const faltam = days.filter((d) => d.status !== DailyStatus.Completed).length;
  if (next && next.id === days[days.length - 1]?.id) return line(DEFAULT_MAP_LINES.ultimoDiaAntesDoCastelo, { semana: weekly.number });
  return line(DEFAULT_MAP_LINES.padrao, { dia: (next ?? days.find((d) => d.status !== DailyStatus.Completed))?.dayNumber ?? '-', faltam, semana: weekly.number });
}

/** Fase 83: visao da semana sem Projeto Semanal - o castelo e o fechamento da semana (ponte feita = semana fechada). */
function buildPracticeOnlyWeekLine(
  weekly: WeeklyDetailDto,
  overview: WeeklyOverviewDto | null,
  days: WeeklyDetailDto['dailies'],
  line: (text: string, values?: Record<string, string | number>, expression?: FocadaLine['expression']) => FocadaLine,
  hasNextWeek: boolean,
): FocadaLine {
  const proxima = weekly.number + 1;
  if (weekly.isClosed) {
    return hasNextWeek
      ? line(WEEK_LINES.semanaFechadaSemProjeto, { semana: weekly.number, proxima }, 'comemorando')
      : line(WEEK_LINES.cursoFechadoSemProjeto, {}, 'comemorando');
  }
  if (overview?.isLocked) return line(WEEK_LINES.semanaTrancada);
  if (overview) {
    const withReinforcement = primaryDays(overview).find((d) => pendingReinforcementOf(overview, d));
    if (withReinforcement) return line(DEFAULT_MAP_LINES.reforcoPendente, { dia: withReinforcement.dayNumber });
  }
  const inProgress = days.find((d) => d.status === DailyStatus.InProgress);
  if (inProgress) return line(WEEK_LINES.emAndamentoSemProjeto, { dia: String(inProgress.dayNumber).padStart(2, '0'), proxima });
  const doneToday = overview && primaryDays(overview).find((d) => d.completedToday);
  if (doneToday) return line(DEFAULT_MAP_LINES.diaFeitoHoje, { dia: doneToday.dayNumber }, 'comemorando');
  const next = days.find((d) => d.isNext);
  if (next && next.id === days[days.length - 1]?.id) return line(WEEK_LINES.pontePendenteSemProjeto, { semana: weekly.number });
  const faltam = days.filter((d) => d.status !== DailyStatus.Completed).length;
  return line(DEFAULT_MAP_LINES.padrao, { dia: (next ?? days.find((d) => d.status !== DailyStatus.Completed))?.dayNumber ?? '-', faltam, semana: weekly.number });
}
