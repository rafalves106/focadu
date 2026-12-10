import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CourseDetailDto } from '../../api/types';
import { lessonCounts, lessonCta, lessonLink, lessonsOf, type LessonItem } from '../../lib/lessons';
import { useLessonsPageSize } from '../../lib/usePageSize';
import { Breadcrumb } from '../ui/Breadcrumb';
import { Button, ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { FocadaLine } from '../ui/FocadaLine';

const STATE_CHIP: Record<LessonItem['state'], { tone: 'neutro' | 'verde'; text: string }> = {
  nova: { tone: 'neutro', text: 'Nova' },
  andamento: { tone: 'verde', text: 'Em andamento' },
  feita: { tone: 'verde', text: 'Feita' },
};

/**
 * Trilha do curso em aulas soltas (formato "aulas", Figma `161:1862` desktop e `161:2009` celular): uma lista de
 * aulas independentes na ordem do curso.json, sem dias, semanas, cadeado nem castelo. Nenhuma aula é trancada;
 * a feita convida a refazer. A aula em andamento é o cartão Destaque e leva o único Primário. À direita (a partir
 * de `xl`), a fala da Focada, o resumo e os atalhos do curso (`aside`). Paginada pra a tela nunca rolar.
 */
export function LessonsTrail({ course, aside }: { course: CourseDetailDto; aside?: ReactNode }) {
  const lessons = lessonsOf(course);
  const counts = lessonCounts(lessons);
  const pageSize = useLessonsPageSize();
  const pages = Math.max(1, Math.ceil(lessons.length / pageSize));
  const [requested, setPage] = useState(0);
  const page = Math.min(requested, pages - 1);
  const shown = lessons.slice(page * pageSize, page * pageSize + pageSize);
  const pct = counts.total > 0 ? Math.round((100 * counts.done) / counts.total) : 0;

  return (
    <div className="tela-cheia flex gap-6 p-4 md:p-6 wide:p-8">
      <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6 lg:short:gap-4">
        <div className="flex shrink-0 flex-col gap-4 lg:short:gap-2">
          <Breadcrumb parts={[course.name, 'Aulas']} />
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-titulo text-primary">Aulas do curso</h1>
            <p className="hidden text-pequeno text-muted md:block">
              {counts.total} {counts.total === 1 ? 'aula' : 'aulas'} · {counts.done} {counts.done === 1 ? 'feita' : 'feitas'}
            </p>
          </div>
        </div>

        <ol className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto md:gap-4 lg:grid-cols-2">
          {shown.map((lesson) => (
            <LessonRow key={lesson.day.id} lesson={lesson} />
          ))}
        </ol>

        {pages > 1 && (
          <nav aria-label="Páginas de aulas" className="flex shrink-0 items-center justify-between gap-4">
            <span className="text-pequeno text-muted">
              Aulas {page * pageSize + 1} a {Math.min((page + 1) * pageSize, lessons.length)} de {lessons.length}
            </span>
            <span className="flex gap-2">
              <Button kind="secundario" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Anteriores
              </Button>
              <Button kind="secundario" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
                Próximas
              </Button>
            </span>
          </nav>
        )}
      </div>

      <aside aria-label="Resumo do curso" className="hidden w-[400px] shrink-0 flex-col gap-6 xl:flex lg:short:gap-4">
        <FocadaLine size="devolutiva">
          {counts.done === counts.total && counts.total > 0
            ? 'Todas as aulas feitas, agente. Qualquer uma pode ser refeita quando você quiser.'
            : 'Aqui cada aula se explica sozinha. Escolha a que quiser: nenhuma fica trancada.'}
        </FocadaLine>
        <Card kind="padrao" eyebrow="Resumo do curso" className="shrink-0">
          <dl className="flex gap-8">
            <Stat value={`${counts.done}/${counts.total}`} label="Feitas" tone="text-primary" />
            <Stat value={`${counts.inProgress}`} label="Em andamento" tone="text-accent" />
            <Stat value={`${counts.fresh}`} label="Novas" tone="text-primary" />
          </dl>
          <div className="h-1.5 bg-stroke" role="progressbar" aria-label="Progresso do curso" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-pequeno text-secondary">{pct}% do curso. Aula feita pode ser refeita quando quiser, sem perder o que já fez.</p>
        </Card>
        {aside}
      </aside>
    </div>
  );
}

function LessonRow({ lesson }: { lesson: LessonItem }) {
  const chip = STATE_CHIP[lesson.state];
  const current = lesson.state === 'andamento';
  return (
    <li>
      <Card kind={current ? 'destaque' : 'padrao'} pad="gap-3 p-3 md:p-4" className="h-full">
        <Link to={lessonLink(lesson)} className="group flex min-w-0 flex-col gap-1" aria-label={`${lesson.title}: ${chip.text.toLowerCase()}`}>
          <span className="truncate text-corpo text-primary group-hover:text-accent">{lesson.title}</span>
          {current && lesson.total > 0 && <span className="text-pequeno text-muted">Parou na atividade {lesson.at} de {lesson.total}</span>}
        </Link>
        <span className="flex items-center justify-between gap-3">
          <Chip tone={chip.tone}>{chip.text}</Chip>
          <ButtonLink kind={current ? 'primario' : 'secundario'} to={lessonLink(lesson)}>
            {lessonCta(lesson)}
          </ButtonLink>
        </span>
      </Card>
    </li>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-rotulo-sm text-secondary">{label}</dt>
      <dd className={`text-titulo ${tone}`}>{value}</dd>
    </div>
  );
}
