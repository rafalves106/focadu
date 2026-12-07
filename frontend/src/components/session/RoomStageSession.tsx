import { roomsApi, type RoomStage } from '../../api/rooms';
import { useApiResource } from '../../api/useApiResource';
import { useSession } from '../../lib/sessionContext';
import { SessionFooter, SessionLayout } from '../SessionShell';
import { Button, ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { FocadaLine } from '../ui/FocadaLine';

// Fase 118: sessão só de sala (dia prático, 1 sala em 3 etapas, uma por sessão). Figma "Salas práticas (proposta)":
// 137:2398 (etapa 1 de 3) e 137:2442 (etapa concluída, próxima liberada). A sessão não tem atividades: a tela leva à sala
// (`/salas/:id?etapa=N&sessao=<daily>`) e, com as tarefas da etapa feitas, fecha a sessão (o servidor confere).

function tasksText(stage: RoomStage | undefined): string {
  if (!stage || stage.taskNumbers.length === 0) return '';
  const first = Math.min(...stage.taskNumbers);
  const last = Math.max(...stage.taskNumbers);
  return first === last ? `tarefa ${first}` : `tarefas ${first} a ${last}`;
}

export function RoomStageSessionScreen({ onComplete, completing }: { onComplete: () => void; completing: boolean }) {
  const { daily, weekly } = useSession();
  const info = daily.roomStage;
  const { data: room } = useApiResource(() => (info?.roomId ? roomsApi.get(info.roomId) : Promise.resolve(null)), [info?.roomId]);
  if (!info) return null;

  const stages = room?.stages ?? [];
  const total = stages.length || info.number;
  const mine = stages.find((s) => s.number === info.number);
  const taskCount = info.taskCount ?? 0;
  const tasksDone = info.tasksDone ?? 0;
  const done = info.done === true || (!!info.roomId && taskCount === 0);
  const roomMissing = !info.roomId;
  const started = tasksDone > 0;
  const link = info.roomId ? `/salas/${info.roomId}?etapa=${info.number}&sessao=${daily.id}` : '/salas';

  const focada = roomMissing
    ? 'A sala deste dia prático ainda não está no ar. Feche a sessão e siga: nada fica travado por isso.'
    : done
      ? `Etapa ${info.number} feita. Feche a sessão${info.number < total ? ' e a próxima etapa já abre' : ''}.`
      : started
        ? `Você já fez ${tasksDone} de ${taskCount} tarefas desta etapa. Falta pouco: volte para a sala.`
        : `Hoje é a etapa ${info.number} da sala. Entre, faça as tarefas dela e volte aqui para fechar a sessão.`;

  return (
    <SessionLayout label={`Sala · etapa ${info.number} de ${total}`} sub="Dia prático" showGauge={false} chain="none" centered>
      <FocadaLine tone={done ? 'acerto' : 'neutro'}>{focada}</FocadaLine>

      <Card kind="destaque" eyebrow={`Dia prático · etapa ${info.number} de ${total}`} title={info.roomTitle ?? 'Sala prática'}>
        {mine && (
          <p className="text-corpo text-primary">
            {mine.title}
            {tasksText(mine) ? ` · ${tasksText(mine)} de ${room?.tasks.length ?? taskCount}` : ''}
          </p>
        )}
        {!roomMissing && taskCount > 0 && (
          <p className="text-pequeno text-muted">
            {tasksDone} de {taskCount} tarefas desta etapa feitas
          </p>
        )}
      </Card>

      {stages.length > 1 && (
        <Card kind="suave" eyebrow="As etapas desta sala · uma sala só">
          <ul className="flex flex-col gap-3">
            {stages.map((s) => (
              <li key={s.number} className="flex items-center justify-between gap-3">
                <span className={s.number === info.number ? 'text-accent' : 'text-primary'}>
                  {s.number} · {s.title}
                </span>
                <Chip tone={s.done ? 'verde' : s.number === info.number ? 'ambar' : 'neutro'}>
                  {s.done ? 'Feita' : s.number === info.number ? 'Hoje' : tasksText(s)}
                </Chip>
              </li>
            ))}
          </ul>
          <p className="text-pequeno text-muted">A máquina e os achados continuam de uma etapa para a outra.</p>
        </Card>
      )}

      <SessionFooter>
        {weekly && (
          <ButtonLink kind="secundario" to={`/start?course=${weekly.courseId}`}>
            Voltar pro mapa
          </ButtonLink>
        )}
        {done || roomMissing ? (
          <Button onClick={onComplete} disabled={completing}>
            {completing ? 'Concluindo...' : 'Fechar a sessão'}
          </Button>
        ) : (
          <ButtonLink to={link}>{started ? `Continuar a etapa ${info.number}` : `Começar a etapa ${info.number}`}</ButtonLink>
        )}
      </SessionFooter>
      {done && !roomMissing && (
        <ButtonLink kind="secundario" to={link}>
          Rever a sala
        </ButtonLink>
      )}
    </SessionLayout>
  );
}
