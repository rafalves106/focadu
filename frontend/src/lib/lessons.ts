import { DailyStatus, type CourseDetailDto, type DailyStatusSummaryDto } from '../api/types';
import { courseDays } from './weekPath';

/** Estado de uma aula solta (curso em "aulas"): nunca trancada. */
export type LessonState = 'nova' | 'andamento' | 'feita';

export interface LessonItem {
  day: DailyStatusSummaryDto;
  /** Posição na lista (1-based), só pra ordenar e dar nome acessível; a tela não mostra "Aula N" como dia. */
  position: number;
  title: string;
  state: LessonState;
  /** Atividade em que parou (1-based) e o total, só em andamento. */
  at: number;
  total: number;
}

/** As aulas do curso na ordem do curso.json, sem reforço. A semana de cada uma não aparece em lugar nenhum. */
export function lessonsOf(course: CourseDetailDto): LessonItem[] {
  return courseDays(course).map(({ day }, i) => {
    const total = day.totalActivities;
    return {
      day,
      position: i + 1,
      title: day.title ?? `Aula ${i + 1}`,
      state: day.status === DailyStatus.Completed ? 'feita' : day.status === DailyStatus.InProgress ? 'andamento' : 'nova',
      at: Math.min(day.completedActivities + 1, Math.max(total, 1)),
      total,
    };
  });
}

export interface LessonCounts {
  total: number;
  done: number;
  inProgress: number;
  fresh: number;
}

export function lessonCounts(lessons: LessonItem[]): LessonCounts {
  const done = lessons.filter((l) => l.state === 'feita').length;
  const inProgress = lessons.filter((l) => l.state === 'andamento').length;
  return { total: lessons.length, done, inProgress, fresh: lessons.length - done - inProgress };
}

export const lessonLink = (lesson: LessonItem) => `/hoje?daily=${lesson.day.id}`;

export const lessonCta = (lesson: LessonItem) => (lesson.state === 'feita' ? 'Refazer' : lesson.state === 'andamento' ? 'Continuar' : 'Começar');

/** A aula que o Início sugere: a em andamento, senão a primeira nova, senão a feita há mais tempo (a 1ª da lista). */
export function suggestedLesson(lessons: LessonItem[]): LessonItem | null {
  return lessons.find((l) => l.state === 'andamento') ?? lessons.find((l) => l.state === 'nova') ?? lessons[0] ?? null;
}
