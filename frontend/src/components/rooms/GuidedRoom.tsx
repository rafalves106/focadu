import { useState, type ReactNode } from 'react';
import { roomsApi, type RoomStage, type RoomState, type RoomTask } from '../../api/rooms';
import { classifyApiError } from '../../lib/apiError';
import { doneTasks, hintsUsedTotal, roomMinutes, roomSubtitle, taskMinutes } from '../../lib/roomText';
import { Breadcrumb } from '../ui/Breadcrumb';
import { Button, ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { FocadaLine } from '../ui/FocadaLine';
import { AttachmentsPane, CheatSheetPane, TestTag } from './RoomDocs';
import { FlagField, HintLadder, MachinePanel, ProgressCard, RoomTabs, TaskRow, type RoomTab } from './RoomParts';

// Fase 117: sala por capítulo (sem voz, dicas em escada, abas Anexos e Cheat sheet). Figma "Salas práticas (proposta)":
// 125:1856 (introdução), 125:2173 (Anexos), 125:2485 (Cheat sheet), 127:1987 (tarefa com escada), 127:2351 (flag certa) e
// 127:2715 (sala concluída). Celular fica como na sala com voz: só o progresso e o aviso de abrir no computador.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function introKey(room: RoomState) {
  return `focadu.sala.intro.${room.id}`;
}

function introSeenBefore(room: RoomState): boolean {
  if (room.tasks.some((t) => t.state === 'Done')) return true;
  try {
    return localStorage.getItem(introKey(room)) === '1';
  } catch {
    return false;
  }
}

/** Fase 118: a sala aberta a partir de uma sessão de etapa (`?etapa=N&sessao=<daily>`): número da etapa e a sessão a que volta. */
export interface RoomStageContext {
  number: number;
  dailyId: string | null;
}

export function GuidedRoomView({
  room,
  courseName,
  roomsLink,
  onRoom,
  stage,
}: {
  room: RoomState;
  courseName?: string;
  roomsLink: string;
  onRoom: (room: RoomState) => void;
  stage?: RoomStageContext | null;
}) {
  const [tab, setTab] = useState<RoomTab>('missao');
  const [docIndex, setDocIndex] = useState(0);
  const [introSeen, setIntroSeen] = useState(() => introSeenBefore(room));
  const [solved, setSolved] = useState<{ taskId: string; answer: string } | null>(null);
  const [machineBusy, setMachineBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [keepGoing, setKeepGoing] = useState(false);

  const attachments = room.attachments ?? [];
  const cheatSheet = room.cheatSheet ?? [];
  const total = room.tasks.length;
  const done = doneTasks(room).length;
  const hints = hintsUsedTotal(room);
  const current = room.tasks.find((t) => t.state === 'Current');
  const findings = room.tasks.flatMap((t) => (t.findingNote ? t.findingNote.split('\n') : []));
  const finished = room.final.completed && !solved;
  // Fase 118: etapa do dia prático. Com as tarefas dela feitas (e sem a tela do achado aberta), a sala mostra a etapa concluída.
  const stages = room.stages ?? [];
  const stageData = stage ? stages.find((s) => s.number === stage.number) : undefined;
  const stageFinished = !!stageData?.done && !solved && !finished && !keepGoing;
  const view = tab !== 'missao' ? tab : finished ? 'resumo' : stageFinished ? 'etapa' : !introSeen && done === 0 ? 'intro' : 'tarefas';
  const where =
    view === 'etapa' ? `Etapa ${stage?.number} concluída` : view === 'anexos' ? 'Anexos' : view === 'cheat' ? 'Cheat sheet' : view === 'resumo' ? 'Concluída' : view === 'intro' ? 'Introdução' : current ? `Tarefa ${current.number} de ${total}` : null;
  const progressText = `${done} de ${total} tarefas · ${plural(hints, 'dica', 'dicas')}${room.startedAt ? ` · ${roomMinutes(room)} min nesta sala` : ''}`;

  const toggleMachine = async (on: boolean) => {
    setMachineBusy(true);
    try {
      onRoom(await roomsApi.setMachine(room.id, on));
    } catch (err) {
      setNotice(classifyApiError(err).message);
    } finally {
      setMachineBusy(false);
    }
  };
  const download = () => {
    roomsApi.downloadEnvironment(room.id, `${room.environmentFolder}.zip`).catch((err: Error) => setNotice(err.message));
  };
  const startInvestigation = () => {
    try {
      localStorage.setItem(introKey(room), '1');
    } catch {
      // sem armazenamento: a introdução volta na próxima visita, só isso
    }
    setIntroSeen(true);
  };
  const readAttachment = (index: number) => {
    setDocIndex(index);
    setTab('anexos');
  };

  const focada =
    view === 'resumo'
      ? 'Sala fechada. Você achou o que procurava sem ninguém te dar o caminho.'
      : view === 'anexos'
        ? 'Anexo é ferramenta de ataque: leia pensando no que cada detalhe permite fazer.'
        : view === 'cheat'
          ? 'Aqui está como ler cada ferramenta. Qual usar, e com quais opções, é decisão sua.'
          : !room.machineOn
            ? 'Primeiro suba a sua máquina: baixe a sala, rode o iniciar.sh e marque aqui ao lado.'
            : solved
              ? 'Achou. Agora siga o fio: o que esse achado abre?'
              : view === 'intro'
                ? `Aqui eu não guio. Cada achado abre o próximo passo.${attachments.length > 0 ? ' Leia os anexos antes de tocar em qualquer coisa.' : ''}`
                : 'Aqui eu não guio. Escolha a ferramenta e leia o que ela devolve.';

  return (
    <div className="tela-cheia flex gap-6 p-4 md:p-6 wide:p-8">
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
        <Breadcrumb parts={[courseName, { label: 'Salas', to: roomsLink }, room.title, where]} />
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-lead text-primary md:text-titulo">{view === 'resumo' ? 'Sala concluída' : room.title}</h1>
          <p className="text-pequeno text-muted">
            {view === 'resumo' ? `${room.title} · ${roomMinutes(room)} min · ${total} tarefas` : roomSubtitle(room)}
          </p>
        </div>
        {notice && <p className="text-pequeno text-alert">{notice}</p>}
        {stage && stageData && <StageBar stage={stageData} total={stages.length} roomTasks={total} />}

        <div className="flex flex-col gap-4 md:hidden">
          <div className="flex flex-col gap-4 border-2 border-dashed border-stroke-strong p-6">
            <FocadaLine size="devolutiva" label="Focada">
              Abra no computador. A sala roda no Docker e no Kali do seu computador; aqui no celular você só acompanha o progresso.
            </FocadaLine>
          </div>
          <ProgressCard done={done} total={total} findings={findings}>
            {progressText}
          </ProgressCard>
        </div>

        <div className="hidden min-h-0 flex-1 flex-col gap-4 md:flex">
          <RoomTabs active={tab} onChange={setTab} />
          {view === 'anexos' && <AttachmentsPane docs={attachments} selected={docIndex} onSelect={setDocIndex} />}
          {view === 'cheat' && <CheatSheetPane docs={cheatSheet} />}
          {view === 'intro' && <Intro room={room} onRead={readAttachment} onStart={startInvestigation} />}
          {view === 'resumo' && <Summary room={room} roomsLink={roomsLink} />}
          {view === 'etapa' && stage && stageData && (
            <StageDone room={room} stage={stageData} stages={stages} dailyId={stage.dailyId} roomsLink={roomsLink} onKeepGoing={() => {
                setKeepGoing(true);
                setTab('missao');
              }}
            />
          )}
          {view === 'tarefas' && (
            <TaskList
              room={room}
              solved={solved}
              onRoom={onRoom}
              onSolved={(taskId, answer) => setSolved({ taskId, answer })}
              onNext={() => setSolved(null)}
            />
          )}
        </div>
      </div>

      <aside aria-label="Máquina e progresso da sala" className="hidden w-[400px] shrink-0 flex-col gap-6 overflow-y-auto md:flex lg:max-xl:w-[360px]">
        <FocadaLine size="devolutiva" tone={view === 'resumo' || solved ? 'acerto' : 'neutro'}>
          {focada}
        </FocadaLine>
        {view === 'resumo' ? (
          <SummarySide room={room} />
        ) : (
          <>
            <MachinePanel room={room} busy={machineBusy} onToggle={(on) => void toggleMachine(on)} onDownload={download} />
            {room.machineOn && (
              <ProgressCard title="Progresso e achados" done={done} total={total} findings={findings}>
                {progressText}
              </ProgressCard>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

function stageTasksText(taskNumbers: number[]): string {
  if (taskNumbers.length === 0) return '';
  const first = Math.min(...taskNumbers);
  const last = Math.max(...taskNumbers);
  return first === last ? `tarefa ${first}` : `tarefas ${first} a ${last}`;
}

/** Faixa da etapa no topo da sala (Fase 118, Figma 137:2398): "Etapa 1 de 3 · tarefas 1 a 3 · 2 de 3 feitas". */
function StageBar({ stage, total, roomTasks }: { stage: RoomStage; total: number; roomTasks: number }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-2 border-stroke bg-surface px-4 py-2">
      <Chip tone={stage.done ? 'verde' : 'ambar'}>{stage.done ? 'Etapa feita' : 'Etapa de hoje'}</Chip>
      <span className="text-rotulo-sm text-primary">
        Etapa {stage.number} de {total} · {stage.title}
      </span>
      <span className="text-pequeno text-muted">
        {stageTasksText(stage.taskNumbers)} de {roomTasks} · {stage.tasksDone} de {stage.taskNumbers.length} feitas
      </span>
    </div>
  );
}

/** Etapa concluída (Figma 137:2442): os achados da etapa, as etapas da sala e o caminho de volta para a sessão. */
function StageDone({
  room,
  stage,
  stages,
  dailyId,
  roomsLink,
  onKeepGoing,
}: {
  room: RoomState;
  stage: RoomStage;
  stages: RoomStage[];
  dailyId: string | null;
  roomsLink: string;
  onKeepGoing: () => void;
}) {
  const findings = room.tasks.filter((t) => stage.taskNumbers.includes(t.number)).flatMap((t) => (t.findingNote ? t.findingNote.split('\n') : []));
  const last = stage.number >= stages.length;
  return (
    <div className="flex flex-col gap-4">
      <Card eyebrow={`O que você achou nesta etapa · ${plural(findings.length, 'achado', 'achados')}`} pad="gap-3 p-6">
        {findings.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {findings.map((f) => (
              <li key={f} className="text-corpo text-primary">
                {f}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-corpo text-primary">As tarefas desta etapa estão feitas e salvas na sala.</p>
        )}
      </Card>
      <Card kind="suave" eyebrow="As etapas desta sala · uma sala só" pad="gap-3 p-6">
        <ul className="flex flex-col gap-3">
          {stages.map((s) => (
            <li key={s.number} className="flex items-center justify-between gap-4">
              <span className={s.number === stage.number ? 'text-rotulo text-accent' : 'text-rotulo text-primary'}>
                {s.number} · {s.title}
              </span>
              <Chip tone={s.done ? 'verde' : 'neutro'}>{s.done ? 'Feita' : stageTasksText(s.taskNumbers)}</Chip>
            </li>
          ))}
        </ul>
        <p className="text-pequeno text-muted">Pode desligar a máquina: os achados ficam salvos e ela sobe de novo na próxima etapa.</p>
      </Card>
      <div className="flex flex-wrap items-center gap-4">
        <ButtonLink to={dailyId ? `/hoje?daily=${dailyId}` : roomsLink}>{dailyId ? 'Voltar para a sessão' : 'Voltar pras salas'}</ButtonLink>
        {!last && (
          <Button kind="secundario" onClick={onKeepGoing}>
            Seguir na sala
          </Button>
        )}
        <p className="text-pequeno text-muted">Feche a sessão lá para liberar {last ? 'a conclusão do dia prático' : 'a próxima etapa'}.</p>
      </div>
    </div>
  );
}

/** Introdução (125:1856): cenário, objetivo, anexos e a ação principal. */
function Intro({ room, onRead, onStart }: { room: RoomState; onRead: (index: number) => void; onStart: () => void }) {
  const attachments = room.attachments ?? [];
  return (
    <div className="flex flex-col gap-4">
      <Card eyebrow="O cenário" pad="gap-3 p-6">
        <p className="text-corpo whitespace-pre-line text-primary">{room.scenario}</p>
      </Card>
      <Card eyebrow="Seu objetivo" pad="gap-3 p-6">
        <p className="text-corpo text-primary">
          {room.summary} São {room.tasks.length} tarefas em cadeia, e cada achado abre a próxima. A prova de cada uma é a flag que você digita.
        </p>
      </Card>
      {attachments.length > 0 && (
        <Card kind="suave" eyebrow={`Anexos desta sala · ${attachments.length}`} pad="gap-3 p-6">
          <ul className="flex flex-col gap-3">
            {attachments.map((doc, i) => (
              <li key={doc.nome} className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="break-all text-rotulo text-accent">{doc.nome}</span>
                  {doc.resumo && <span className="text-pequeno text-secondary">{doc.resumo}</span>}
                </span>
                <Button kind="secundario" onClick={() => onRead(i)}>
                  Ler o anexo
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-pequeno text-muted">Ficam aqui, fora do Kali. Só entra documento que o ataque usa.</p>
        </Card>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={onStart}>Começar a investigação</Button>
        {!room.machineOn && <p className="text-pequeno text-muted">Antes, suba a sua máquina (painel ao lado).</p>}
      </div>
    </div>
  );
}

/** Lista da missão: tarefas feitas e trancadas recolhem pra tela caber sem rolar (a atual e a seguinte ficam à vista). */
function TaskList({
  room,
  solved,
  onRoom,
  onSolved,
  onNext,
}: {
  room: RoomState;
  solved: { taskId: string; answer: string } | null;
  onRoom: (room: RoomState) => void;
  onSolved: (taskId: string, answer: string) => void;
  onNext: () => void;
}) {
  const focusIndex = Math.max(
    0,
    room.tasks.findIndex((t) => t.id === solved?.taskId || t.state === 'Current'),
  );
  const earlier = room.tasks.slice(0, Math.max(0, focusIndex - 1));
  const before = focusIndex > 0 ? room.tasks[focusIndex - 1] : null;
  const focus = room.tasks[focusIndex];
  const after = room.tasks[focusIndex + 1] ?? null;
  const rest = room.tasks.slice(focusIndex + 2);
  const lockedNote = (task: RoomTask) => (task.number - 1 === focus.number && solved ? 'Abre com a Próxima tarefa' : `Abre depois da Tarefa ${task.number - 1}`);
  return (
    <ol className="flex flex-col gap-2">
      {earlier.length > 0 && (
        <li className="flex h-12 items-center gap-4 border-2 border-stroke bg-surface px-6">
          <span className="text-rotulo-sm text-accent">T1{earlier.length > 1 ? ` a T${earlier.length}` : ''}</span>
          <span className="min-w-0 flex-1 truncate text-corpo text-secondary">{plural(earlier.length, 'tarefa feita', 'tarefas feitas')}</span>
        </li>
      )}
      {before && <TaskRow room={room} task={before} prefix={`T${before.number}`} />}
      {solved && solved.taskId === focus.id ? (
        <SolvedCard room={room} task={focus} answer={solved.answer} onNext={onNext} />
      ) : (
        <TaskCard key={focus.id} room={room} task={focus} onRoom={onRoom} onSolved={onSolved} />
      )}
      {after && <TaskRow room={room} task={after} prefix={`T${after.number}`} lockedNote={lockedNote(after)} />}
      {rest.length > 0 && (
        <li className="flex h-12 items-center gap-4 border-2 border-stroke px-6">
          <span className="text-rotulo-sm text-muted">+ {plural(rest.length, 'tarefa', 'tarefas')}</span>
          <span className="text-pequeno text-muted">trancada{rest.length > 1 ? 's' : ''}</span>
        </li>
      )}
    </ol>
  );
}

function Eyebrow({ room, task }: { room: RoomState; task: RoomTask }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-rotulo-sm text-secondary">
        Tarefa {task.number} de {room.tasks.length}
        {task.chainLabel ? ` · ${task.chainLabel}` : ''}
      </p>
      {task.testId && <TestTag id={task.testId} url={task.testUrl} />}
    </div>
  );
}

/** Tarefa atual (127:1987): contexto curto, pergunta, campo, escada de dicas e a ação principal. Sem áudio. */
function TaskCard({
  room,
  task,
  onRoom,
  onSolved,
}: {
  room: RoomState;
  task: RoomTask;
  onRoom: (room: RoomState) => void;
  onSolved: (taskId: string, answer: string) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);

  const check = async () => {
    if (!answer.trim()) return setWrong('Digite a resposta que você achou no alvo.');
    setChecking(true);
    setWrong(null);
    try {
      const result = await roomsApi.submitFlag(room.id, task.id, answer);
      if (result.correct) {
        onSolved(task.id, answer);
        onRoom(result.room);
      } else setWrong('Ainda não é essa. Confira no alvo e tente de novo: errar aqui não custa nada.');
    } catch (err) {
      setWrong(classifyApiError(err).message);
    } finally {
      setChecking(false);
    }
  };
  const reveal = async () => {
    setHintBusy(true);
    try {
      onRoom(await roomsApi.revealHint(room.id, task.id));
    } catch (err) {
      setWrong(classifyApiError(err).message);
    } finally {
      setHintBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-3 border-2 border-accent bg-surface p-6 shadow-[4px_4px_0_0_var(--color-accent-shadow)]">
      <Eyebrow room={room} task={task} />
      <h2 className="text-lead text-primary">{task.title}</h2>
      <p className="text-corpo whitespace-pre-line text-primary">
        {task.theory} {task.question}
      </p>
      <FlagField
        label={`Sua resposta${task.answerFormat ? ` · ${task.answerFormat}` : ''}`}
        value={answer}
        placeholder="Digite o que você achou"
        error={wrong}
        onChange={(value) => {
          setAnswer(value);
          setWrong(null);
        }}
        onSubmit={() => void check()}
      />
      <HintLadder task={task} busy={hintBusy} onReveal={() => void reveal()} />
      <div className="flex flex-wrap items-center gap-4">
        <Button loading={checking} onClick={() => void check()}>
          Conferir a resposta
        </Button>
        <p className="text-pequeno text-muted">Errar não custa nada. A flag é a prova: sem áudio.</p>
      </div>
    </li>
  );
}

/** Flag certa (127:2351): o achado registrado e a ação principal "Próxima tarefa". */
function SolvedCard({ room, task, answer, onNext }: { room: RoomState; task: RoomTask; answer: string; onNext: () => void }) {
  const next = room.tasks.find((t) => t.number === task.number + 1);
  return (
    <li className="flex flex-col gap-3 border-2 border-accent bg-surface p-6 shadow-[4px_4px_0_0_var(--color-accent-shadow)]">
      <Eyebrow room={room} task={task} />
      <h2 className="text-lead text-primary">{task.title}</h2>
      <FlagField label="Sua resposta" value={answer} placeholder="" correct />
      {task.finding && (
        <div className="flex items-center gap-4 border-2 border-accent bg-accent-tint px-4 py-3">
          <Chip tone="verde">Achado registrado</Chip>
          <p className="min-w-0 flex-1 text-corpo text-primary">{task.finding}</p>
        </div>
      )}
      <p className="text-pequeno text-muted">
        Dicas usadas nesta tarefa: {task.hintsUsed ?? 0} de {task.hintCount ?? 0}.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={onNext}>{next ? 'Próxima tarefa' : 'Ver o resumo da sala'}</Button>
        {next && <p className="text-pequeno text-muted">Tarefa {next.number}: {next.title}</p>}
      </div>
    </li>
  );
}

/** Sala concluída (127:2715): todas as tarefas com tempo e dicas. */
function Summary({ room, roomsLink }: { room: RoomState; roomsLink: string }): ReactNode {
  return (
    <>
      <ol className="flex flex-col gap-2">
        {room.tasks.map((task) => (
          <TaskRow key={task.id} room={room} task={task} prefix={`T${task.number}`} />
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-4">
        <ButtonLink to={roomsLink}>Voltar pras salas</ButtonLink>
        <p className="text-pequeno text-muted">Veja o que abriu na lista de salas.</p>
      </div>
    </>
  );
}

function SummarySide({ room }: { room: RoomState }) {
  const hints = hintsUsedTotal(room);
  const hardest = room.tasks.reduce<RoomTask | null>((top, t) => ((t.hintsUsed ?? 0) > (top?.hintsUsed ?? 0) ? t : top), null);
  const minutes = room.tasks.reduce((sum, t) => sum + (taskMinutes(room, t) ?? 0), 0);
  return (
    <Card eyebrow="Resumo da sala">
      <div className="flex gap-8">
        <span className="flex flex-col gap-1">
          <span className="text-titulo text-accent">{minutes || roomMinutes(room)}</span>
          <span className="text-rotulo-sm text-muted">min na sala</span>
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-titulo text-primary">
            {room.tasks.length}/{room.tasks.length}
          </span>
          <span className="text-rotulo-sm text-muted">flags</span>
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-titulo text-primary">{hints}</span>
          <span className="text-rotulo-sm text-muted">{hints === 1 ? 'dica usada' : 'dicas usadas'}</span>
        </span>
      </div>
      {hardest && (hardest.hintsUsed ?? 0) > 0 && (
        <p className="text-pequeno text-secondary">
          A tarefa que mais pediu dica foi a {hardest.number} ({plural(hardest.hintsUsed ?? 0, 'dica', 'dicas')}): {hardest.title}.
        </p>
      )}
    </Card>
  );
}
