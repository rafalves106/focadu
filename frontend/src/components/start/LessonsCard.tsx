import type { CourseDetailDto } from '../../api/types';
import { lessonCounts, lessonCta, lessonLink, lessonsOf } from '../../lib/lessons';
import { ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';

/**
 * "Aulas do curso" do Início no formato "aulas" (Figma `161:2045`/`161:2131`): no lugar do Caminho da semana. Mostra
 * quantas aulas estão feitas e novas, três aulas pra escolher (a em andamento primeiro) e o atalho pra lista toda.
 */
export function LessonsCard({ course }: { course: CourseDetailDto }) {
  const lessons = lessonsOf(course);
  const counts = lessonCounts(lessons);
  const order = { andamento: 0, nova: 1, feita: 2 } as const;
  const picks = [...lessons].sort((a, b) => order[a.state] - order[b.state] || a.position - b.position).slice(0, 3);
  return (
    <Card
      kind="padrao"
      eyebrow="Aulas do curso"
      title={<span className="hidden md:inline">{`${counts.done} de ${counts.total} feitas · ${counts.fresh} ${counts.fresh === 1 ? 'nova' : 'novas'}`}</span>}
      pad="gap-4 p-4 md:p-6"
      className="shrink-0"
    >
      <ul className="flex flex-col gap-2">
        {picks.map((lesson) => (
          <li key={lesson.day.id} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-3">
              <span className="truncate text-corpo text-primary">{lesson.title}</span>
              {lesson.state !== 'nova' && <Chip tone="verde">{lesson.state === 'feita' ? 'Feita' : 'Em andamento'}</Chip>}
            </span>
            <ButtonLink kind="secundario" to={lessonLink(lesson)} className="hidden md:inline-flex">
              {lessonCta(lesson)}
            </ButtonLink>
          </li>
        ))}
      </ul>
      <ButtonLink kind="secundario" to={`/start?course=${course.id}`} className="w-full md:w-auto">
        Ver as {counts.total} aulas
      </ButtonLink>
    </Card>
  );
}
