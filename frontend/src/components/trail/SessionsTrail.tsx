import { useState, type CSSProperties } from 'react';
import { DailyStatus, type CourseDetailDto, type MonthlyOverviewDto } from '../../api/types';
import { currentStop } from '../../lib/focadaMapLines';
import { chapterSessions, chapterStudyDays, pendingReinforcements, sessionNode, type PendingReinforcement, type StudyDay } from '../../lib/sessionsTrail';
import { completedTodayCount, courseDoneToday, pendingSessionRoom } from '../../lib/weekPath';
import { ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { DayNode } from './DayNode';
import { RoomMarkBox } from './WeekPath';

/** O botão Primário da trilha (o mesmo `StopAction` da página): a ação que o curso pede agora. */
export interface SessionsTrailAction {
  primary: { label: string; to: string } | null;
  after?: string | null;
  note: string | null;
}

/**
 * Trilha do curso em sessões (Figma "Proposta · Trilha por capítulos · dia de 3 sessões"): trilho de capítulos à
 * esquerda e, à direita, os dias do capítulo escolhido, cada dia com até `sessionsPerDay` sessões. Reforço pendente
 * aparece no nó da sessão, no cartão do dia e no trilho; reforço aberto tranca a sessão nova (regra `reforco_pendente`).
 * O capítulo é o módulo do curso; com um módulo só o trilho some e o painel ocupa a largura toda.
 */
export function SessionsTrail({ course, action }: { course: CourseDetailDto; action: SessionsTrailAction | null }) {
  const chapters = [...course.monthlies].sort((a, b) => a.number - b.number);
  const stop = currentStop(course);
  const [picked, setPicked] = useState<string | null>(null);
  const atStop = chapters.find((c) => stop && c.weeklies.some((w) => w.id === stop.week.id)) ?? chapters[0] ?? null;
  const chapter = chapters.find((c) => c.id === picked) ?? atStop;
  if (!chapter) return null;

  const perDay = Math.max(1, course.sessionsPerDay ?? 1);
  const reinforcements = pendingReinforcements(course);
  const gate = { doneToday: courseDoneToday(course), roomPending: pendingSessionRoom(course) !== null, reinforcementOpen: reinforcements.some((r) => r.open) };
  const days = chapterStudyDays(course, chapter, perDay);
  const sessions = chapterSessions(chapter);
  const done = sessions.filter((s) => s.status === DailyStatus.Completed).length;
  const todayCount = completedTodayCount(course);
  const hasRooms = sessions.some((s) => s.sessionRoom);
  const first = days[0]?.index;
  const last = days[days.length - 1]?.index;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 md:gap-6 lg:short:gap-4">
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-6">
        {chapters.length > 1 && (
          <nav aria-label="Capítulos" className="flex shrink-0 flex-col gap-2 lg:w-[300px] lg:overflow-y-auto">
            <p className="hidden text-rotulo-sm text-secondary lg:block">Capítulos</p>
            <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
              {chapters.map((c) => (
                <li key={c.id} className="shrink-0 lg:shrink">
                  <ChapterItem chapter={c} current={c.id === chapter.id} reinforcements={reinforcements} onPick={() => setPicked(c.id)} />
                </li>
              ))}
            </ul>
          </nav>
        )}

        <section aria-label={`Dias do capítulo ${chapter.title}`} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <header className="flex shrink-0 flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-lead text-primary">{chapter.title}</h2>
              <p className="text-pequeno text-muted">
                {sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'} · {done} feitas
                {first !== undefined && last !== undefined ? ` · ${first === last ? `dia ${first}` : `dias ${first} a ${last}`}` : ''}
              </p>
            </div>
            {action?.primary && (
              <div className="hidden shrink-0 flex-col gap-1 lg:flex">
                <ButtonLink to={action.primary.to} className="w-[200px]">
                  {action.primary.label}
                </ButtonLink>
                {action.after && <span className="text-pequeno text-muted">{action.after}</span>}
              </div>
            )}
          </header>
          <ol className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            {days.map((d) => (
              <StudyDayCard key={d.index} day={d} perDay={perDay} todayCount={todayCount} reinforcements={reinforcements} gate={gate} />
            ))}
          </ol>
        </section>
      </div>

      <Legend hasRooms={hasRooms} />
    </div>
  );
}

function ChapterItem({
  chapter,
  current,
  reinforcements,
  onPick,
}: {
  chapter: MonthlyOverviewDto;
  current: boolean;
  reinforcements: PendingReinforcement[];
  onPick: () => void;
}) {
  const sessions = chapterSessions(chapter);
  const done = sessions.filter((s) => s.status === DailyStatus.Completed).length;
  const ids = new Set(sessions.map((s) => s.id));
  const pending = reinforcements.filter((r) => ids.has(r.origin.id)).length;
  const finished = sessions.length > 0 && done === sessions.length;
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={current ? 'true' : undefined}
      className={`flex w-full items-center justify-between gap-3 border-2 px-3 py-2 text-left text-corpo whitespace-nowrap lg:whitespace-normal ${
        current ? 'border-accent bg-accent-tint text-accent' : finished ? 'border-stroke bg-surface text-secondary hover:text-primary' : 'border-stroke bg-surface text-muted hover:text-primary'
      }`}
    >
      <span className="min-w-0">{chapter.title}</span>
      <span className="flex shrink-0 items-center gap-2 text-rotulo-sm">
        {pending > 0 && <span className="size-2.5 bg-project" role="img" aria-label={`${pending} ${pending === 1 ? 'reforço pendente' : 'reforços pendentes'}`} />}
        <span className={finished ? 'text-accent' : ''}>
          {done}/{sessions.length}
        </span>
      </span>
    </button>
  );
}

function StudyDayCard({
  day,
  perDay,
  todayCount,
  reinforcements,
  gate,
}: {
  day: StudyDay;
  perDay: number;
  todayCount: number;
  reinforcements: PendingReinforcement[];
  gate: { doneToday: boolean; roomPending: boolean; reinforcementOpen: boolean };
}) {
  const highlight = day.sessions.some((c) => c.day.status === DailyStatus.InProgress || (c.day.isNext && !c.week.isLocked));
  const allDone = day.sessions.every((c) => c.day.status === DailyStatus.Completed);
  const mine = day.sessions.filter((c) => c.inChapter);
  const firstMine = mine[0];
  const crossesBefore = firstMine ? day.sessions.some((c) => !c.inChapter && c.day.dayNumber < firstMine.day.dayNumber) : false;
  const crossesAfter = mine.length > 0 ? day.sessions.some((c) => !c.inChapter && c.day.dayNumber > mine[mine.length - 1].day.dayNumber) : false;
  const edge = crossesBefore && firstMine ? `O capítulo abre na S${firstMine.day.dayNumber}` : crossesAfter ? `O próximo capítulo abre na S${day.sessions.find((c) => !c.inChapter)?.day.dayNumber}` : null;
  const own = reinforcements.filter((r) => day.sessions.some((c) => c.day.id === r.origin.id));
  const reinforcementText = own.map((r) => `Reforço da S${r.origin.dayNumber} · ${r.open ? 'aberto, vem antes' : 'abre amanhã'}`).join(' · ');
  const tone = highlight ? 'text-accent' : allDone ? 'text-secondary' : 'text-muted';
  return (
    <li className="shrink-0">
      <Card kind={highlight ? 'destaque' : 'padrao'} pad="gap-3 px-5 py-4" aria-label={`Dia ${day.index}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className={`text-rotulo-sm ${tone}`}>Dia {day.index}</span>
          <span className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-rotulo-sm">
            {reinforcementText && (
              <span className="flex items-center gap-2 text-project">
                <span aria-hidden="true" className="size-2.5 bg-project" />
                {reinforcementText}
              </span>
            )}
            {highlight && (
              <span className="text-accent">
                Hoje · {Math.min(todayCount, perDay)} de {perDay}
              </span>
            )}
            {!highlight && edge && <span className="text-muted">{edge}</span>}
          </span>
        </div>
        <ol className="grid grid-cols-1 gap-3 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ '--n': perDay } as CSSProperties}>
          {day.sessions.map((cell) => {
            const node = sessionNode(cell, gate);
            return (
              <li key={cell.day.id} className={`flex items-start gap-3 ${cell.inChapter ? '' : 'opacity-60'}`}>
                <DayNode node={node} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className={`text-pequeno ${node.state === 'trancado' ? 'text-muted' : node.state === 'atual' ? 'text-primary' : 'text-secondary'}`}>
                    {cell.day.title ?? `Sessão ${cell.day.dayNumber}`}
                  </span>
                  {node.room && (
                    <span className="flex items-center gap-2 text-rotulo-sm text-muted">
                      <RoomMarkBox mark={node.room} small />
                      sala
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    </li>
  );
}

function Legend({ hasRooms }: { hasRooms: boolean }) {
  const items = [
    { box: 'border-accent bg-accent', text: 'Feito' },
    { box: 'border-accent bg-accent-tint', text: 'Atual' },
    { box: 'border-stroke bg-surface', text: 'Trancado' },
    { box: 'border-project bg-project', text: 'Reforço pendente' },
  ];
  return (
    <ul aria-hidden="true" className="hidden shrink-0 flex-wrap items-center gap-x-6 gap-y-2 lg:flex">
      {items.map((i) => (
        <li key={i.text} className="flex items-center gap-2 text-rotulo-sm text-secondary">
          <span className={`block size-3 border-2 ${i.box}`} />
          {i.text}
        </li>
      ))}
      {hasRooms && (
        <li className="flex items-center gap-2 text-rotulo-sm text-secondary">
          <RoomMarkBox mark="feita" small />
          <RoomMarkBox mark="pendente" small />
          <RoomMarkBox mark="trancada" small />
          Sala da sessão: feita, pendente, trancada
        </li>
      )}
      <li className="text-rotulo-sm text-muted">Cada cartão é um dia: até as sessões da cota diária</li>
    </ul>
  );
}
