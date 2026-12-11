// Espelha os DTOs de backend/src/Focadu.Application (System.Text.Json serializa em camelCase por
// padrao no ASP.NET Core, confirmado empiricamente contra a Api real). Enums do C# chegam como
// numero (a ordem dos valores importa - ver os enums correspondentes em Focadu.Domain.Enums).

export const ActivityType = {
  Quiz: 0,
  WordMatch: 1,
  Cloze: 2,
  Roleplay: 3,
  VoiceSummary: 4,
  Reading: 5,
  Video: 6,
  // Fase 79: passo de codigo da ponte ("code comigo") - codigo + saida conferidos pela IA.
  CodeStep: 7,
  // Missao no terminal (dias normais do Linux): o proprio navegador confere a saida, sem IA e sem tentativa.
  TerminalMission: 8,
  // Fase 113: ordenar linhas (Parsons) da ponte intercalada - nota no servidor, ordem certa so no fim.
  Parsons: 9,
} as const;
export type ActivityType = (typeof ActivityType)[keyof typeof ActivityType];

// WeekPendingClosure (Fase 54): todas as Dailies da Weekly concluidas, falta o projeto (ou a publicacao) pra liberar a proxima - "/hoje" devolve a ultima Daily dessa Weekly com este modo.
// NeedsProjectLanguage (Fase 69): a Daily de hoje e a ponte pro projeto (uma versao por linguagem) e a linguagem do projeto ainda nao foi escolhida - vem sem atividades.
// SessionRoomPending (Fase 111): curso em sessoes, a proxima sessao so abre com a sala da sessao anterior feita - `session.pendingRoom` traz a sala.
export const DailyAccessMode = { Start: 0, Resume: 1, Replay: 2, ReadOnly: 3, Blocked: 4, WeekPendingClosure: 5, NeedsProjectLanguage: 6, SessionRoomPending: 7 } as const;
export type DailyAccessMode = (typeof DailyAccessMode)[keyof typeof DailyAccessMode];

export const ActivityStatus = { Pending: 0, Completed: 1 } as const;
export type ActivityStatus = (typeof ActivityStatus)[keyof typeof ActivityStatus];

export const AnswerMode = { MultipleChoice: 0, FreeText: 1 } as const;
export type AnswerMode = (typeof AnswerMode)[keyof typeof AnswerMode];

export const TerminalQuality = { Ideal: 0, Suboptimal: 1, Poor: 2 } as const;
export type TerminalQuality = (typeof TerminalQuality)[keyof typeof TerminalQuality];

export const DailyStatus = { Locked: 0, Available: 1, InProgress: 2, Completed: 3 } as const;
export type DailyStatus = (typeof DailyStatus)[keyof typeof DailyStatus];

export const CourseStatus = { Draft: 0, Active: 1, Archived: 2 } as const;

/** Fase 111: Daily = 1 por dia (padrao); Sessions = ate `sessionsPerDay` sessoes por dia, com a sala entre elas (molde D). */
export const StudyFormat = { Daily: 0, Sessions: 1, Lessons: 2 } as const;
export type StudyFormat = (typeof StudyFormat)[keyof typeof StudyFormat];
export type CourseStatus = (typeof CourseStatus)[keyof typeof CourseStatus];
export type CuratedContentType = 0 | 1 | 2; // Reading, Video, File (Fase 79: arquivo pra baixar, ex. ponte.pcap)

// Nomes que a Api de autoria espera no campo `type` do request (case-insensitive, ver
// CreateCuratedContentUseCase.ParseType) - a mesma ordem do enum acima.
export const CURATED_CONTENT_TYPE_NAMES = ['Reading', 'Video'] as const;

export const WeeklyProjectStatus = { Pending: 0, Submitted: 1, Evaluated: 2 } as const;
export type WeeklyProjectStatus = (typeof WeeklyProjectStatus)[keyof typeof WeeklyProjectStatus];

// Fase 59 (piloto Semana 1): linguagem do Projeto Semanal - lista fechada (curadoria mantem
// repositorio-modelo + referencias por linguagem, ver secret/rascunhos/linguagem-preferida-e-
// referencias-do-projeto.md). O mesmo nome serve de rotulo (Python/JavaScript nao precisam de
// traducao) e de valor que a Api espera no campo "language" dos requests.
export const ProjectLanguage = { Python: 1, JavaScript: 2 } as const;
export type ProjectLanguage = (typeof ProjectLanguage)[keyof typeof ProjectLanguage];
export const PROJECT_LANGUAGE_NAMES: Record<ProjectLanguage, string> = {
  [ProjectLanguage.Python]: 'Python',
  [ProjectLanguage.JavaScript]: 'JavaScript',
};

// Em que ponto da escolha de linguagem o aluno esta num Projeto Semanal (Fase 59) - ver
// WeeklyProjectDto abaixo. Semana sem variantes de linguagem (fora do piloto) e sempre None, igual
// sempre foi antes desta fase.
export const ProjectLanguageStep = { None: 0, NeedsPreference: 1, NeedsChoice: 2, Chosen: 3 } as const;
export type ProjectLanguageStep = (typeof ProjectLanguageStep)[keyof typeof ProjectLanguageStep];

export const PublicationPlatform = { LinkedIn: 1, GitHub: 2 } as const;
export type PublicationPlatform = (typeof PublicationPlatform)[keyof typeof PublicationPlatform];
// Nomes que a Api espera no campo `platform` do request de submissao (case-insensitive, ver
// Program.cs) - mesma ordem/convencao de CURATED_CONTENT_TYPE_NAMES.
export const PUBLICATION_PLATFORM_NAMES: Record<PublicationPlatform, string> = {
  [PublicationPlatform.LinkedIn]: 'LinkedIn',
  [PublicationPlatform.GitHub]: 'GitHub',
};

export const PublicationStatus = { NotRequired: 0, Pending: 1, Submitted: 2, Validated: 3, Failed: 4 } as const;
export type PublicationStatus = (typeof PublicationStatus)[keyof typeof PublicationStatus];

/** ActivityType -> rotulo de UI (usado pra "proxima etapa" no StartDashboard/CourseDetailPage, Fase 8). */
export const ACTIVITY_TYPE_LABEL: Record<ActivityType, string> = {
  [ActivityType.Quiz]: 'Quiz do dia',
  [ActivityType.WordMatch]: 'Associe os termos',
  [ActivityType.Cloze]: 'Complete a frase',
  [ActivityType.Roleplay]: 'Roleplay',
  [ActivityType.VoiceSummary]: 'Resumo falado',
  [ActivityType.Reading]: 'Leitura',
  [ActivityType.Video]: 'Vídeo',
  [ActivityType.CodeStep]: 'Passo de código',
  [ActivityType.TerminalMission]: 'Missão no terminal',
  [ActivityType.Parsons]: 'Ordenar linhas',
};

// IsCorrect vem nulo ate a atividade ter uma ActivityResponse - gabarito escondido antes de
// responder (ver Focadu.Application.Dailies.DailyStateMapper).
export interface QuizOptionDto {
  id: string;
  text: string;
  isCorrect: boolean | null;
}

// WordMatch (Fase 23): termos e definicoes chegam em 2 listas separadas (nao aninhadas) - a
// correspondencia entre elas e o proprio gabarito, so revelada depois de responder (ver
// WordMatchTermDto.correctDefinitionId). Definicoes vem embaralhadas pelo backend a cada carga.
export interface WordMatchTermDto {
  id: string;
  text: string;
  correctDefinitionId: string | null;
}

export interface WordMatchDefinitionDto {
  id: string;
  text: string;
}

export interface RoleplayOptionDto {
  id: string;
  text: string;
  nextNodeId: string | null;
}

export interface RoleplayNodeDto {
  id: string;
  nodeKey: string;
  text: string;
  isTerminal: boolean;
  terminalQuality: TerminalQuality | null;
  options: RoleplayOptionDto[];
}

export interface ActivityResponseDto {
  id: string;
  activityId: string;
  attemptNumber: number;
  score: number;
  passed: boolean;
  transcript: string | null;
  justification: string | null;
  aiFeedback: string | null;
  createdAt: string;
  /** Conversa por voz (molde v1): resposta correta da curadoria, 1a parte da devolutiva. */
  correctAnswer?: string | null;
  /** Conversa por voz (molde v1): pontos a melhorar no conteudo, 2a parte da devolutiva. */
  improvementPoints?: string | null;
}

export interface DailyActivityDto {
  id: string;
  type: ActivityType;
  orderIndex: number;
  contentId: string | null;
  status: ActivityStatus;
  answerMode: AnswerMode;
  prompt: string | null;
  expectedAnswer: string | null;
  quizOptions: QuizOptionDto[];
  wordMatchTerms: WordMatchTermDto[];
  wordMatchDefinitions: WordMatchDefinitionDto[];
  roleplayNodes: RoleplayNodeDto[];
  responses: ActivityResponseDto[];
  /** Fase 79: so em CodeStep (passo de codigo da ponte) - nulo nos outros tipos. */
  codeStep?: CodeStepDto | null;
  /** So em TerminalMission: as missoes do bloco, conferidas no navegador. */
  missions?: TerminalMissionDto[] | null;
  /** So em TerminalMission (terminal v3): a cola "Comandos de hoje" - vazia em bloco curado antes dela. */
  commands?: TerminalCommandDto[] | null;
  /** VoiceSummary (molde v1): pista mostrada no lugar do texto do bloco. */
  hint?: string | null;
  /** VoiceSummary (molde v1): e a pergunta final ("explique o dia com suas palavras"). */
  isFinalQuestion?: boolean;
  /** Pergunta final: os 3 topicos-pista. */
  topics?: string[] | null;
  /** Molde v1: alvo de aprendizagem (t1 a t15) que a atividade cobra. */
  target?: string | null;
  /** Fase 113: Quiz que e um Prever da ponte intercalada - errar nao conta erro do dia. */
  isPrediction?: boolean;
  /** Fase 113: so em Parsons (ordenar linhas). */
  parsons?: ParsonsDto | null;
}

/**
 * Fase 113: ordenar linhas. `lines` vem embaralhada (estavel por atividade); `solution` (a ordem certa) so quando o passo
 * acaba (`done`: passou ou gastou `maxAttempts`); `lastCheck` diz, por posicao, se a linha da ultima conferencia estava certa.
 */
export interface ParsonsDto {
  fixedLines: string[];
  lines: string[];
  done: boolean;
  maxAttempts: number;
  solution: string[] | null;
  lastCheck: boolean[] | null;
  priorCode: string | null;
}

/** Fase 113: linha marcada do codigo inicial (1 = 1a linha do `codeStarter`). */
export interface CodeMarkDto {
  line: number;
  kind: 'Lacuna' | 'Erro';
}

/** Fase 113: conferencia da Focada - roda o script de novo trocando `from` por `to` e compara com `expectedOutput`. */
export interface CodeCheckDto {
  from: string;
  to: string;
  expectedOutput: string;
}

/** Aquecimento (molde v1): pergunta de dia anterior que o aluno ja respondeu; o gabarito ja foi revelado antes. */
export interface WarmupQuestionDto {
  activityId: string;
  sourceDailyId: string;
  weekNumber: number;
  dayNumber: number;
  type: ActivityType;
  answerMode: AnswerMode;
  prompt: string | null;
  expectedAnswer: string | null;
  quizOptions: QuizOptionDto[];
  lastScore: number;
}

/** Feedback do dia: clareza 1 a 5, onde travou e comentario. Um por Daily, regravavel. */
export interface DayFeedbackDto {
  dailyId: string;
  clarity: number;
  stuckActivityId: string | null;
  stuckActivityType: ActivityType | null;
  comment: string | null;
  updatedAt: string;
}

export interface SubmitDayFeedbackBody {
  clarity: number;
  stuckActivityId: string | null;
  comment: string | null;
}

/** Um item da cola "Comandos de hoje": sintaxe generica (`chmod 640 arq`) e o que ela faz. */
export interface TerminalCommandDto {
  command: string;
  description: string;
}

/**
 * Missao do bloco `TerminalMission`. O laboratorio confere depois de cada comando digitado e TODA condicao
 * informada precisa valer: `command` (regex sobre o comando), `output` (regex sobre a saida dele) e
 * `probe` + `state` (roda `probe` em silencio e confere a saida dele com a regex `state` - o estado do sistema).
 * Nada aqui e segredo: o servidor nao confere nada.
 */
export interface TerminalMissionDto {
  title: string;
  prompt: string;
  /** Dicas fixas em dois niveis: 1 = o conceito, 2 = o comando. */
  hints: string[];
  /** O que reparar, mostrado quando a missao e cumprida. */
  note: string;
  check: { command: string | null; output: string | null; probe: string | null; state: string | null };
  /** Terminal v3: o porque da missao, numa frase (nulo em missao curada antes). */
  situation?: string | null;
  /** Terminal v3: o que o aluno vai ver quando der certo. */
  goal?: string | null;
  /** Terminal v3: os passos em palavras, so em missao de mais de um comando. */
  steps?: string[] | null;
}

/**
 * Passo de codigo da ponte (Fase 79, "code comigo"). `priorCode` e o script ate antes deste passo (o
 * que os passos anteriores entregaram: a tentativa aprovada ou a solucao) - nulo enquanto o passo
 * anterior nao acabou. `solution`/`expectedOutput` so vem depois que o passo acaba (`done`: passou ou
 * gastou `maxAttempts` tentativas). Nas respostas, `transcript` e o codigo enviado, `justification` a
 * saida colada e `aiFeedback` a fala da Focada.
 */
export interface CodeStepDto {
  priorCode: string | null;
  done: boolean;
  maxAttempts: number;
  solution: string | null;
  expectedOutput: string | null;
  /** Fase 86: este passo roda no laboratorio do dia (`DailyStateDto.lab`); falso/ausente = fluxo da Fase 79 (colar a saida). */
  labEnabled?: boolean;
  /** Fase 86: codigo com que o editor abre (nulo = vazio; nas pontes o editor abre com o script acumulado). */
  codeStarter?: string | null;
  /** Fase 86: dicas da Focada por passo (0 fora do laboratorio); nao contam como tentativa. */
  maxHints?: number;
  /** Fase 86: as dicas ja dadas neste passo, da 1a pra ultima. */
  hints?: CodeStepHintDto[] | null;
  /** Fase 113 (ponte intercalada): linhas de lacuna/erro do `codeStarter`. */
  marks?: CodeMarkDto[] | null;
  /** Fase 113: conferencia da Focada (rodar de novo com outra entrada). */
  check?: CodeCheckDto | null;
  /** Fase 113: o passo "refaz" o trecho anterior - `codeStarter` ja vem com ele quando o passo nao tem codigo inicial proprio. */
  replaces?: boolean;
}

/** Fase 86: uma dica da Focada num passo com laboratorio - tres blocos curtos. */
export interface CodeStepHintDto {
  number: number;
  right: string;
  wrong: string;
  improve: string;
  createdAt: string;
}

/** Fase 95: 'sqlite' = o aluno escreve SQL puro, que roda no SQLite do Pyodide (banco novo a cada execucao). */
export type LabRuntime = 'python' | 'javascript' | 'bash' | 'sqlite';

/**
 * Fase 86: laboratorio de codigo do dia (nulo = dia sem laboratorio). Quem roda o codigo e o navegador do
 * aluno (src/lab/); `fileContentIds` sao os File do "Material de hoje" que ja vem no ambiente.
 */
export interface LabConfigDto {
  runtime: LabRuntime;
  /** So no bash: 'basico' ou 'servidor'. */
  image: 'basico' | 'servidor' | null;
  fileContentIds: string[];
  packages: string[];
  services: string[];
  /** Arquivo que o aluno cria/edita (auditor.py, investigar.sh). */
  entry: string;
  /** Comando de exemplo que roda o `entry` (no Linux, o aluno digita). */
  command: string;
  timeoutSeconds: number;
  /** Bash: linhas de shell rodadas como root antes do terminal abrir (usuarios, grupos, arquivos). SQLite: comandos SQL que montam o banco do dia. */
  setup: string[];
  /** Bash: usuario em que o terminal entra depois do `setup` (nulo = root). */
  user: string | null;
}

/** Fase 86: o que o laboratorio produziu ao rodar o passo - vai junto do envio e da dica. */
export interface LabRunPayload {
  output: string;
  exitCode: number;
  /** Linux: historico de comandos digitados, com a saida de cada um. */
  commands?: { command: string; output: string }[];
  /** Fase 113: saida da conferencia da Focada (o script rodado de novo com a troca do `codeCheck`). */
  checkOutput?: string;
}

export interface CodeStepHintResponse {
  hint: CodeStepHintDto;
  hintsUsed: number;
  hintsLeft: number;
}

export interface DailyStateDto {
  id: string;
  weeklyId: string;
  dayNumber: number;
  date: string;
  status: DailyStatus;
  isReinforcement: boolean;
  penaltyPoints: number;
  /** Fase 15: sempre EvaluationPolicy.DailyPenaltyThreshold (backend) - pro PenaltyHeaderBadge nunca hardcodar o valor. */
  penaltyThreshold: number;
  accessMode: DailyAccessMode;
  activities: DailyActivityDto[];
  /** Fase 56: id da Daily de reforco ainda nao concluida da matricula - so vem preenchido em GET /api/today (null nos demais e quando nao ha reforco pendente). Alimenta o botao "Ir para a sessao de reforco" (`PendingReinforcementCard`). */
  pendingReinforcementDailyId: string | null;
  /** Fase 79: repositorio (GitHub ou Forgejo) do script da ponte "code comigo" - opcional, so depois de concluir. */
  codeRepositoryUrl?: string | null;
  /** Fase 86: laboratorio de codigo do dia - nulo/ausente = dia sem laboratorio. */
  lab?: LabConfigDto | null;
  /** Fase 111: curso em sessoes - concluidas hoje, limite do curso e a sala da sessao anterior que falta. Nulo em curso Daily. */
  session?: SessionInfoDto | null;
  /** Curso de aulas soltas (StudyFormat.Lessons): "Aula" no lugar de "Dia N", sem contagem do dia. */
  isLesson?: boolean;
  /** Fase 113: 'intercalada' = ponte intercalada com editor fixo (molde Foco dividido); nulo nos outros dias. */
  bridgeFormat?: 'intercalada' | null;
  /** Fase 113: saida do script pronto, a previa do terminal na Abertura. */
  bridgePreview?: string | null;
  /** Fase 118: sessao so de sala (dia pratico, 1 sala em 3 etapas) - sem atividades; conclui quando as tarefas da etapa estao feitas. */
  roomStage?: DailyRoomStageDto | null;
}

/** Fase 118: sala e etapa de uma sessao so de sala, com o progresso da etapa (so no estado do dia; na trilha vem so slug e numero). */
export interface DailyRoomStageDto {
  slug: string;
  number: number;
  roomId?: string | null;
  roomTitle?: string | null;
  taskCount?: number;
  tasksDone?: number;
  done?: boolean;
}

export interface SessionInfoDto {
  completedToday: number;
  perDay: number;
  pendingRoom: SessionRoomDto | null;
}

export interface SessionRoomDto {
  id: string;
  slug: string;
  title: string;
  /** Fase 112: pro Destaque do Início ("40 min · Kali + Vitrine"). Ausente em resposta antiga. */
  estimatedMinutes?: number;
  machineLabel?: string;
}

/** Fase 112: a sala de uma sessão na trilha (Marca de sala, Chip da Visão da semana). */
export interface DailySessionRoomDto {
  id: string;
  title: string;
  status: 'Locked' | 'Available' | 'InProgress' | 'Completed';
}

export interface SubmitActivityResponseResult {
  response: ActivityResponseDto;
  dailyReinforcementTriggered: boolean;
  reinforcementDailyId: string | null;
  weeklyReinforcementTriggered: boolean;
}

// Reforco (diario/semanal), quando existe, ja foi disparado antes (durante alguma resposta
// anterior) - so aqui o cliente tem certeza de ter visto todas as atividades da Daily.
// gemsEarned/streakAfterCompletion (Fase 14): gemsEarned e 0 em replay/cap mensal atingido;
// streakAfterCompletion e sempre o streak "ao vivo", mesmo quando esta conclusao nao mexeu nele.
// wasReinforcementBonus (Fase 15): elegibilidade ao Bonus de Superacao, independente de quantas
// Gems o cap mensal efetivamente permitiu (so usar pra escolher a COPY quando gemsEarned > 0).
export interface CompleteDailyResult {
  daily: DailyStateDto;
  dailyReinforcementTriggered: boolean;
  reinforcementDailyId: string | null;
  weeklyReinforcementTriggered: boolean;
  weeklyReinforcementId: string | null;
  gemsEarned: number;
  streakAfterCompletion: number;
  wasReinforcementBonus: boolean;
}

/**
 * GET /api/users/me/gamification (Fase 14) - Gems acumuladas + streak atual/recorde do usuario
 * logado. streakJustBroken (Fase 10, retomada): true na 1a leitura apos currentStreak virar 0 por
 * inatividade e ainda nao reconhecida - dispara a tela "Streak Perdido" (ver
 * api.acknowledgeStreakBreak).
 */
export interface GamificationSummaryDto {
  totalGems: number;
  currentStreak: number;
  longestStreak: number;
  streakJustBroken: boolean;
  /** Fase 69: ultimo dia (yyyy-mm-dd) da pausa da ofensiva que cobre hoje - projeto semanal aberto, sem Daily pra fazer. Nulo sem pausa. */
  streakPausedUntil: string | null;
  /** Fase 69: a folga movel (1 dia sem estudo a cada 7) esta livre hoje. */
  streakRestAvailable: boolean;
}

export interface CourseSummaryDto {
  id: string;
  name: string;
  status: CourseStatus;
  monthlyCount: number;
}

export interface CourseProgressDto {
  totalDailies: number;
  completedDailies: number;
  reinforcementDailies: number;
  completionPercentage: number;
}

export interface WeeklyOverviewDto {
  id: string;
  number: number;
  title: string;
  theme: string | null;
  totalDailies: number;
  completedDailies: number;
  weakDailies: number;
  hasWeeklyReinforcement: boolean;
  /** Fase 8: status por dia, pra grids de navegacao (Detalhes do Curso) sem round-trip extra por semana. */
  days: DailyStatusSummaryDto[];
  /** Fase 11: true quando ESTA Weekly esta com o modulo completo mas sem publicacao Validated - trava as proximas Weeklies (o que a trilha usa pra trancar e `isLocked`, abaixo). */
  requiresPublicationToUnlock: boolean;
  /** Fase 55: true quando alguma Weekly ANTERIOR do mesmo curso ainda nao fechou (projeto nao avaliado / publicacao nao validada) - "se existe um projeto pendente, todas as semanas seguintes ficam bloqueadas". Calculado no servidor, a mesma regra do 409 ao iniciar uma Daily. */
  isLocked: boolean;
  /** Fase 65: status do Projeto Semanal desta semana (null se ainda nao existe) - estado do castelo no mapa da trilha. */
  projectStatus: WeeklyProjectStatus | null;
  /** Fase 83: semana sem Projeto Semanal (curso de pre-requisito) - o castelo e o fechamento da semana. */
  isPracticeOnly?: boolean;
  /** Fase 83: semana fechada (Dailies originais concluidas e, se houver, projeto avaliado). */
  isClosed?: boolean;
}

/** Resumo enxuto de uma Daily pra grids de navegacao (Fase 8) - versao mais leve de DailyOverviewDto. */
export interface DailyStatusSummaryDto {
  id: string;
  dayNumber: number;
  date: string;
  status: DailyStatus;
  isReinforcement: boolean;
  totalActivities: number;
  completedActivities: number;
  /** Fase 65: titulo do material do dia (balao do ponto no mapa da trilha). */
  title: string | null;
  /** Fase 65: a proxima Daily da matricula (DailySequencing.FindNext) - onde a Focada fica no mapa. */
  isNext: boolean;
  /** Fase 65: Daily de reforco gerada a partir desta - o mapa mostra o selo no ponto deste dia. */
  reinforcementDailyId: string | null;
  /** Fase 65: concluida hoje (hora local) - fala "por hoje acabou" da Focada no mapa. */
  completedToday: boolean;
  /** Molde v1: dia de ponte (DailyTemplate.IsBridge) - a trilha marca a ponte por aqui, nao pela posicao do dia. */
  isBridge?: boolean;
  /** Fase 112: sala da sessao (curso em sessoes). Nulo/ausente em curso Daily ou dia sem sala. */
  sessionRoom?: DailySessionRoomDto | null;
  /** Fase 118: sessao so de sala (dia pratico) - a trilha marca "Sala · etapa N". */
  roomStage?: DailyRoomStageDto | null;
}

export interface MonthlyOverviewDto {
  id: string;
  number: number;
  title: string;
  weeklies: WeeklyOverviewDto[];
  /** Fase 45: certificacoes de mercado que este modulo (curadoria estatica) ja cobre/aproxima. */
  certifications: CertificationCoverageDto[];
}

/** Fase 45: cobertura curada (manual, nunca gerada por IA) de uma certificacao de mercado por modulo. */
export interface CertificationCoverageDto {
  certificationCode: string;
  certificationName: string;
  certifier: string;
  coveredDomains: string;
}

export interface DailyReinforcementSummaryDto {
  dailyId: string;
  weeklyId: string;
  dayNumber: number;
  date: string;
  activityCount: number;
}

export interface WeeklyReinforcementSummaryDto {
  id: string;
  weeklyId: string;
  triggeredAt: string;
  weakDailyIds: string[];
}

export interface CourseDetailDto {
  id: string;
  name: string;
  status: CourseStatus;
  progress: CourseProgressDto;
  monthlies: MonthlyOverviewDto[];
  dailyReinforcements: DailyReinforcementSummaryDto[];
  weeklyReinforcements: WeeklyReinforcementSummaryDto[];
  /** Fase 111: ausente em resposta antiga = Daily. */
  studyFormat?: StudyFormat;
  sessionsPerDay?: number;
}

export interface DailyOverviewDto {
  id: string;
  dayNumber: number;
  date: string;
  status: DailyStatus;
  isReinforcement: boolean;
  penaltyPoints: number;
  isWeakDay: boolean;
  /** Fase 38b: true quando esta e a Daily nao-reforco de menor DayNumber ainda nao concluida em TODA a matricula - a unica Locked/Available que pode ser iniciada agora. Date nao serve mais pra decidir isso (ver WeeklyDetailPage). */
  isNext: boolean;
  /** Titulo do material do dia (Leitura, ou Video como fallback) - null se o dia nao tiver nenhum dos dois. So usado por WeeklyDetailPage. */
  title: string | null;
  totalActivities: number;
  completedActivities: number;
  passedActivities: number;
  /** Molde v1: dia de ponte (DailyTemplate.IsBridge) - WeekTrail/WeeklyDetailPage marcam a ponte por aqui, nao pela posicao do dia. */
  isBridge?: boolean;
}

export interface CuratedContentDto {
  id: string;
  type: CuratedContentType;
  title: string;
  externalUrl: string | null;
  bodyText: string | null;
  /**
   * So preenchido por GET /api/curated-content/{id} (Fase 21/22) - 1 analogia por seção "####" do
   * bodyText (mesma ordem), gerada por IA a partir dos interesses do usuário, quando a leitura e o
   * perfil permitem. [] quando não há personalização pra este conteúdo/usuário.
   */
  personalizedAnalogies?: string[];
  /** Fonte oficial da leitura (molde v1 da curadoria): "Nome: url; Nome: url". Fora do corpo do texto. */
  source?: string | null;
}

/** Fase 59: link de referencia (biblioteca/documentacao) da linguagem escolhida - curadoria manual, cada um conferido na mão. */
export interface ProjectReferenceDto {
  id: string;
  /** Nulo = comum a todas as linguagens da semana (ex: uma RFC). */
  language: ProjectLanguage | null;
  title: string;
  url: string;
  documents: string;
  lastVerifiedAt: string | null;
}

export interface WeeklyProjectDto {
  id: string;
  /** Fase 59: vazio enquanto o projeto nao foi disponibilizado (languageStep NeedsPreference/NeedsChoice) - o texto so vem depois que o aluno escolhe a linguagem. */
  specText: string;
  status: WeeklyProjectStatus;
  /** Fase 38: true enquanto as Dailies originais da semana nao estiverem todas concluidas - Weekly.SubmitProject recusa o envio nesse estado. So faz sentido junto de Status Pending; uma vez Submitted/Evaluated, sempre false. */
  isLocked: boolean;
  submissionUrl: string | null;
  /** Fase 16: nota (0-100) da avaliação, preenchida junto com Status Evaluated. Nulo até então. */
  score: number | null;
  feedback: string | null;
  /** Fase 60: últimos 8 caracteres do token do Forgejo valendo - o valor inteiro só vem uma vez, em api.generateForgejoToken. Nulo até o aluno gerar o 1o. */
  forgejoTokenLastEight: string | null;
  /** Username do aluno no Forgejo - junto do token acima, é o que o `git clone` HTTP pede ao autenticar. */
  forgejoUsername: string | null;
  /** Fase 59 (piloto Semana 1): ver ProjectLanguageStep. */
  languageStep: ProjectLanguageStep;
  /** Fase 59: linguagem escolhida (definitiva). Nulo ate a escolha - e sempre nulo com languageStep None. */
  language: ProjectLanguage | null;
  /** Fase 59: todas as linguagens que a semana oferece. Vazio com languageStep None (semana fora do piloto). */
  supportedLanguages: ProjectLanguage[];
  /** Fase 59: so com languageStep NeedsChoice - as linguagens da semana que o aluno marcou no perfil, entre as quais ele escolhe agora. */
  choosableLanguages: ProjectLanguage[];
  /** Fase 59: so com languageStep Chosen - as referencias da linguagem escolhida, mais as comuns a todas. */
  references: ProjectReferenceDto[];
  /** Fase 64: falas do briefing da Focada, escritas pela curadoria. Vazio na semana sem briefing ou antes do projeto ser disponibilizado. */
  briefing: string[];
  /** Fase 64: falas de estado que esta semana sobrescreve (ver lib/focadaLines.ts pras chaves e as padrao). */
  stateLines: Partial<Record<FocadaStateKey, string>>;
}

/** Fase 64: estados do projeto com fala propria da Focada (espelha WeeklyTemplate.StateLineKeys no backend). */
export type FocadaStateKey = 'repositorio' | 'entregue' | 'avaliadoAlta' | 'avaliadoBaixa';

/** Fase 60: resposta de POST /api/users/me/forgejo-token - único momento em que o token inteiro aparece (a Focadu não guarda). */
export interface ForgejoTokenDto {
  forgejoUsername: string;
  accessToken: string;
  generatedAt: string;
}

/** Fase 100b: resposta de GET /api/weeklies/{id}/project/readme - texto Markdown do README.md do fork do aluno. */
export interface WeeklyProjectReadmeDto {
  text: string;
}

export interface WeeklyDetailDto {
  id: string;
  monthlyId: string;
  /** Fase 29: resolvido no backend via Monthly.CourseId - o Caderninho de Anotacoes usa isso pra montar o link "CADERNINHO" e o autocomplete de tags a partir do contexto de uma Daily em andamento. */
  courseId: string;
  number: number;
  title: string;
  theme: string | null;
  dailies: DailyOverviewDto[];
  curatedContents: CuratedContentDto[];
  project: WeeklyProjectDto | null;
  reinforcements: WeeklyReinforcementSummaryDto[];
  /** Fase 11: true quando ESTA Weekly completou o modulo mas ainda falta publicacao Validated. */
  requiresPublicationToUnlock: boolean;
  /** Fase 15: true quando existe um reforco semanal (2+ dias fracos) ainda nao totalmente atendido - so indicador, nunca bloqueia nada. */
  hasPendingWeeklyReinforcement: boolean;
  /** Fase 45: certificacoes de mercado do Monthly ao qual esta Weekly pertence. */
  moduleCertifications: CertificationCoverageDto[];
  /** Fase 81: linguagem dos passos de codigo nos cursos sem projeto ("Bash", "Python"); null no Web Security. */
  practiceLanguage?: string | null;
  /** Fase 83: semana sem Projeto Semanal - fecha no castelo da semana. */
  isPracticeOnly?: boolean;
  /** Fase 83: semana fechada (Dailies originais concluidas e, se houver, projeto avaliado). */
  isClosed?: boolean;
}

// Ranking (Fase 16) - Score de Estudo, metrica de QUALIDADE (diferente de Gems, que recompensa
// consistencia/conclusao). "weekly"/"monthly" sao por POSICAO no curriculo de cada matricula (a
// WeeklyTemplate/Monthly atual, nao calendario real) - ver GetCourseRankingUseCase no backend.
export type RankingScope = 'weekly' | 'monthly' | 'course';

// equippedNameColor (Fase 18): token estavel (Name do CosmeticItem equipado, ex: "Verde Neon"),
// nao um hex - o frontend mapeia token -> cor de verdade (ver lib/cosmeticStyle.ts), mesmo padrao
// de BadgeDto.code -> label/icone. Nulo quando o usuario nao tem nenhuma cor de nome equipada.
export interface RankingEntryDto {
  userId: string;
  displayName: string;
  score: number;
  position: number;
  equippedNameColor: string | null;
  /** Fase 72: o agente em pixel art da pessoa (podio/placar), nulo sem agente criado. */
  look: AgentLookDto | null;
}

/** currentUserEntry e null so quando o usuario logado nao tem matricula neste curso. */
export interface RankingResultDto {
  /** Fase 72: quem esta logo acima do usuario, mesmo fora do top 10 ("Proximo alvo"). */
  aheadEntry: RankingEntryDto | null;
  totalEntries: number;
  /** Fase 72: semana atual do usuario e se ela ja fechou (senao o recorte Semana avisa). */
  currentWeekNumber: number | null;
  currentWeekScored: boolean;
  topEntries: RankingEntryDto[];
  currentUserEntry: RankingEntryDto | null;
}

// Squad (Fase 24) - grupo com 1 dono (ownerUserId) + membros. coLeaderUserId (Fase 24b) e
// opcional, promovido pelo Owner - herda a lideranca se o Owner sair (senao, o membro mais
// antigo). joinCode e gerado na 1a vez que alguem pede o ranking do proprio squad (lazy, ver
// GetSquadRankingUseCase).
export interface SquadDto {
  id: string;
  name: string;
  ownerUserId: string;
  coLeaderUserId: string | null;
  createdAt: string;
}

/**
 * totalGems/averageGems sao sempre o saldo TOTAL de cada membro (Gems nao tem recorte semana/mes
 * no dominio, diferente de Score) - so totalScore/averageScore respeitam `scope`. currentUserEntry
 * nunca e null aqui (diferente de RankingResultDto): se a chamada teve sucesso, o usuario logado
 * necessariamente e membro deste squad. `members` e so a pagina pedida (squad nao tem cap de
 * tamanho, Fase 24c) - `page`/`pageSize`/`totalMembers` describem o resto. coLeaderDisplayName vem
 * resolvido contra o squad inteiro (pode nao estar em `members` se ele nao esta na pagina atual).
 */
export interface SquadRankingResultDto {
  squadId: string;
  squadName: string;
  joinCode: string;
  ownerUserId: string;
  coLeaderUserId: string | null;
  coLeaderDisplayName: string | null;
  members: RankingEntryDto[];
  currentUserEntry: RankingEntryDto | null;
  totalScore: number;
  averageScore: number;
  totalGems: number;
  averageGems: number;
  page: number;
  pageSize: number;
  totalMembers: number;
}

/** Fase 72: agente em pixel art de um membro do squad - pele e o Code da peca por camada. */
export interface AgentLookDto {
  skinTone: number;
  top: string | null;
  bottom: string | null;
  hair: string | null;
  shoes: string | null;
}

export interface SquadMemberDto {
  userId: string;
  displayName: string;
  /** Nulo enquanto o membro nao criou o agente. */
  look: AgentLookDto | null;
  studiedToday: boolean;
  lastStudiedOn: string | null;
  joinedAt: string;
}

/** Meta da semana do squad (Fase 72): Dailies somadas de segunda a domingo; recompensa ainda nao definida. */
export interface SquadWeeklyGoalDto {
  completed: number;
  target: number;
  studiedToday: number;
  weekStart: string;
}

export type SquadActivityType = 'daily' | 'reinforcement' | 'project' | 'purchase' | 'agent' | 'joined';

/**
 * Atividade do feed do QG (Fase 72) - derivada no backend, nao persistida. `key` identifica a atividade
 * pro GG. `score` nulo quando o autor esconde as notas (ou no reforco).
 */
export interface SquadActivityDto {
  key: string;
  type: SquadActivityType;
  userId: string;
  displayName: string;
  occurredAt: string;
  dayNumber: number | null;
  weekNumber: number | null;
  score: number | null;
  itemName: string | null;
  itemRarity: CosmeticRarity | null;
  cheers: number;
  cheeredByMe: boolean;
}

/**
 * Pedido pra entrar num squad (Fase 77) visto por quem pediu: "pending" (aguardando o lider/colider,
 * vence em `expiresAt`) ou "rejected" (recusado - nao pode pedir de novo pra este squad).
 */
/** Revisao por IA das notas de um dia (Fase 78). `upToDate` falso = as notas mudaram depois (libera "Revisar de novo"). */
export interface NotesReviewDto {
  dailyId: string;
  strengths: string;
  missing: string;
  materialCheck: string;
  noteCount: number;
  createdAt: string;
  upToDate: boolean;
}

export interface NotesReviewsDto {
  reviews: NotesReviewDto[];
  remainingToday: number;
  dailyLimit: number;
}

export interface SquadJoinRequestDto {
  id: string;
  squadId: string;
  squadName: string;
  status: 'pending' | 'rejected';
  createdAt: string;
  expiresAt: string;
}

export type SquadJoinRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'rejectionUndone';

/** Um pedido na aba Notificacoes do QG (so lider e colider). `decidedByName` nulo quando foi voce (`decidedByMe`). */
export interface SquadJoinRequestEntryDto {
  id: string;
  userId: string;
  displayName: string;
  look: AgentLookDto | null;
  status: SquadJoinRequestStatus;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  decidedByName: string | null;
  decidedByMe: boolean;
}

export interface SquadJoinRequestsDto {
  pending: SquadJoinRequestEntryDto[];
  decided: SquadJoinRequestEntryDto[];
}

export interface SquadHqDto {
  squadId: string;
  name: string;
  joinCode: string;
  ownerUserId: string;
  coLeaderUserId: string | null;
  createdAt: string;
  members: SquadMemberDto[];
  weeklyGoal: SquadWeeklyGoalDto;
  feed: SquadActivityDto[];
}

export interface SquadCheerResultDto {
  activityKey: string;
  cheers: number;
  cheeredByMe: boolean;
}

/** Fase 121: token pessoal de integracao (agente externo, so leitura). Nunca traz o segredo, so o prefixo. */
export type IntegrationScope = 'ler:today' | 'ler:progresso' | 'ler:notas' | 'ler:gamificacao';
export type IntegrationTokenStatus = 'ativo' | 'expirado' | 'revogado';

export interface IntegrationTokenDto {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: IntegrationScope[];
  createdAtUtc: string;
  expiresAtUtc: string;
  lastUsedAtUtc: string | null;
  revokedAtUtc: string | null;
  status: IntegrationTokenStatus;
}

/** O `secret` so existe nesta resposta: depois dela nenhuma rota devolve o token inteiro. */
export interface CreatedIntegrationTokenDto {
  token: IntegrationTokenDto;
  secret: string;
}

/** Fase 72: status de um dia no cartao "Últimos 14 dias" do Perfil. */
export type StudyDayStatus = 'studied' | 'rest' | 'paused' | 'missed' | 'today' | 'before';

export interface StudyCalendarDto {
  days: { date: string; status: StudyDayStatus }[];
  lastSession: { dayNumber: number; isReinforcement: boolean; completedAt: string; score: number | null } | null;
}

// Marketplace de Cosmeticos (Fase 17) - catalogo fixo via seed, sem autoria via Api ainda.
// Fase 71: Top/Bottom/Hair/Shoes sao as camadas do agente em pixel art (mesmos numeros do enum C#).
export const CosmeticSlot = { AvatarFrame: 0, NameColor: 1, ProfileBanner: 2, Top: 3, Bottom: 4, Hair: 5, Shoes: 6 } as const;
export type CosmeticSlot = (typeof CosmeticSlot)[keyof typeof CosmeticSlot];

// Nomes que a Api de unequip espera no campo "slot" do request (case-insensitive, ver
// Program.cs) - mesma convencao de CURATED_CONTENT_TYPE_NAMES/PUBLICATION_PLATFORM_NAMES.
export const COSMETIC_SLOT_NAMES: Record<CosmeticSlot, string> = {
  [CosmeticSlot.AvatarFrame]: 'AvatarFrame',
  [CosmeticSlot.NameColor]: 'NameColor',
  [CosmeticSlot.ProfileBanner]: 'ProfileBanner',
  [CosmeticSlot.Top]: 'Top',
  [CosmeticSlot.Bottom]: 'Bottom',
  [CosmeticSlot.Hair]: 'Hair',
  [CosmeticSlot.Shoes]: 'Shoes',
};

export const CosmeticRarity = { Common: 0, Rare: 1, Epic: 2, Legendary: 3 } as const;
export type CosmeticRarity = (typeof CosmeticRarity)[keyof typeof CosmeticRarity];

/** Owned/Equipped ja resolvidos pro usuario logado - o frontend nunca precisa cruzar inventario/equipados manualmente. */
export interface CosmeticItemDto {
  id: string;
  name: string;
  slot: CosmeticSlot;
  rarity: CosmeticRarity;
  priceGems: number;
  owned: boolean;
  equipped: boolean;
  /** Fase 71: chave do sprite em pixel art ("parte-de-cima/moletom") - nulo nos itens da Fase 17, ainda sem arte. */
  code: string | null;
  /** Fase 71: peca do kit basico, dada na criacao do agente - nunca vendida. */
  isStarter: boolean;
}

/** Agente em pixel art (Fase 71): tom de pele de 1 a 5; as pecas sao os itens com `equipped`. */
export interface AgentDto {
  skinTone: number;
}

/**
 * Devolvido por GET catalog e por toda acao de compra/equipar/desequipar/agente - sempre o catalogo
 * inteiro recalculado, nunca precisa de uma 2a chamada. Fase 71: `agent` nulo = agente ainda nao
 * criado; `showcaseItemIds` = vitrine da semana (ate 6, na ordem do sorteio); `showcaseRenewsOn` =
 * a proxima segunda (yyyy-MM-dd), quando a vitrine troca.
 */
export interface MarketplaceCatalogDto {
  totalGems: number;
  items: CosmeticItemDto[];
  agent: AgentDto | null;
  showcaseItemIds: string[];
  showcaseRenewsOn: string;
}

// Troféus/Badges (Fase 17) - todos calculados sob demanda no backend. `code` e estavel
// ("streak_7", "streak_30", "easy_weekly", "embaixador", "founder") - label/icone/descricao sao
// so apresentacao, o frontend decide (mesmo padrao de DailyStatus -> lib/statusBadge.ts).
export interface BadgeDto {
  code: string;
  achieved: boolean;
  progress: number;
}

export interface UserBadgesDto {
  badges: BadgeDto[];
}

export interface ReferralInfoDto {
  referralCode: string;
  confirmedReferralCount: number;
}

export interface ModulePublicationDto {
  weeklyId: string;
  status: PublicationStatus;
  platform: PublicationPlatform | null;
  submittedUrl: string | null;
  generatedDraft: string | null;
  validationError: string | null;
  /** Fase 107: campos da imagem de conclusao da semana - so na resposta do rascunho (nao persistido). */
  image?: PublicationImageDto | null;
}

/** Fase 107: o que a Focada preenche na imagem de conclusao da semana (lib/weekCompletionImage.ts). */
export interface PublicationImageDto {
  courseName: string | null;
  weekNumber: number;
  totalWeeks: number;
  weekTitle: string;
  highlights: string[];
  projectTitle: string | null;
}

export interface ApiErrorBody {
  error: string;
  message: string;
}

// Autenticacao (Fase 12) - sessao via cookie httpOnly, nunca via token acessivel a partir do JS.
// profileCompletedAt (Fase 13): nulo ate a Entrevista de Perfil ser concluida - SplashPage/pos-
// login usam isso pra decidir se redirecionam pra /onboarding (ver lib/onboarding.ts).
// interests/additionalProfileNotes (Fase 18): o que ja foi salvo na Entrevista de Perfil - usado
// pela aba "Informações" do Perfil, sem precisar de um endpoint novo (UserDto ja e buscado em
// /auth/me pelo AuthContext).
export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  profileCompletedAt: string | null;
  interests: string[];
  additionalProfileNotes: string | null;
  /** Fase 59: linguagens que o aluno topa usar nos Projetos Semanais, marcadas na Entrevista de Perfil. Vazio ate ele marcar. */
  preferredLanguages: ProjectLanguage[];
  /** Fase 72: o "desde set/2026" do Perfil. */
  createdAt: string;
  /** Fase 72: Configuracoes > "nao mostrar minhas notas no feed do squad". */
  hideScoresInSquadFeed: boolean;
  /** Fase 75: chaves do guia das telas ja vistas ("tour:app", "tela:loja"...). */
  seenGuides: string[];
  /** Fase 93: quando confirmou o e-mail com o codigo (nulo = ainda nao). */
  emailVerifiedAt: string | null;
  /** Fase 93: sessao presa em "Confira seu e-mail" - so vem preenchido nas respostas de auth. */
  emailVerificationPending?: boolean;
  /** Fase 94: mostra o item "Gestao" no menu global. So aparencia - a Api confere o papel em cada rota /api/admin. */
  isAdmin?: boolean;
  /** Fase 102: nao aceitou a versao vigente dos termos - ProtectedRoute leva para /aceite. */
  termsAcceptancePending?: boolean;
  /** Fase 102: quando aceitou os termos (nulo = nunca). */
  termsAcceptedAt?: string | null;
  /** Fase 96: nome da turma do aluno (nulo = sem turma). O Start mostra no lugar de "+ Explorar cursos". */
  cohortName?: string | null;
}

/** Fase 93: GET /api/auth/signup-status - o que a tela de login precisa saber antes de ter sessao. */
export interface SignupStatusDto {
  inviteOnly: boolean;
  emailVerification: boolean;
  contactEmail: string | null;
}

/** Fase 93: resposta do envio do codigo; `resendInSeconds` alimenta o "Reenviar em 0:45". */
export interface EmailVerificationStatusDto {
  alreadyVerified: boolean;
  sent: boolean;
  resendInSeconds: number;
}

// referralCode (Fase 17): opcional - codigo invalido/de ninguem so e ignorado no backend, nunca bloqueia o registro.
export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  referralCode?: string;
  /** Fase 93: convite de tester (obrigatorio com Signup:InviteOnly ligada). */
  inviteCode?: string;
  /** Fase 102: obrigatorio - o servidor recusa o cadastro sem o aceite (termos_obrigatorios). */
  acceptTerms: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// Redefinicao de senha (Fase 41) - forgotPassword sempre devolve 200 (mesmo pra email nao
// cadastrado, ver RequestPasswordResetUseCase no backend).
export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

// Matricula (Fase 13) - Onboarding/Selecao de Curso.
/** Fase 84: situacao do aluno num curso recomendado (espelha RecommendedCourseStatus do backend). */
export const RecommendedCourseStatus = {
  NotStarted: 0,
  InProgress: 1,
  Completed: 2,
} as const;
export type RecommendedCourseStatus = (typeof RecommendedCourseStatus)[keyof typeof RecommendedCourseStatus];

export interface RecommendedCourseDto {
  id: string;
  name: string;
  estimatedDuration: string;
  status: RecommendedCourseStatus;
}

export interface AvailableCourseDto {
  id: string;
  title: string;
  description: string;
  estimatedDuration: string;
  /** Fase 84: o que ajuda saber antes (vazio = comeca do zero). */
  requirements: string[];
  /** Fase 84: cursos que a Focadu recomenda antes deste - so recomendacao, os cursos sao livres. */
  recommendedBefore: RecommendedCourseDto[];
  /** Fase 84: cursos que recomendam este antes ("Prepara pro Web Security"). */
  preparesFor: string[];
  preparesText: string | null;
}

export interface EnrollmentDto {
  id: string;
  courseId: string;
  courseName: string;
  enrolledAt: string;
}

// Curriculo de um curso (Course -> Monthly -> WeeklyTemplate), sem exigir matricula (Fase 13b) -
// so `/admin/conteudo` usa isso, ver GetCourseCurriculumUseCase.
export interface WeeklyTemplateSummaryDto {
  id: string;
  number: number;
  title: string;
  theme: string | null;
}

export interface MonthlyCurriculumDto {
  id: string;
  number: number;
  title: string;
  weeklyTemplates: WeeklyTemplateSummaryDto[];
}

export interface CourseCurriculumDto {
  id: string;
  name: string;
  monthlies: MonthlyCurriculumDto[];
}

/** WeeklyTemplate (curriculo), sem exigir matricula (Fase 13b) - ver GetWeeklyTemplateDetailUseCase. */
export interface WeeklyTemplateDetailDto {
  id: string;
  monthlyId: string;
  number: number;
  title: string;
  theme: string | null;
  curatedContents: CuratedContentDto[];
}

/**
 * GET /api/system/ai-status (Fase 28) - status de cada provedor de IA externo (hoje so Groq, ver
 * GroqHealthCheckService). `configured=false` (chave ausente) implica `available=false` sem sequer
 * o backend ter tentado a chamada de teste. Alimenta o ponto de status da IA no avatar do agente e a linha das Configuracoes (Fase 109).
 */
export interface AiProviderStatusDto {
  provider: string;
  configured: boolean;
  available: boolean;
  errorMessage: string | null;
  checkedAt: string;
}

/**
 * Caderninho de Anotacoes (Fase 29). weekNumber/dayNumber/dailyDate vem do backend (Note nunca
 * duplica isso - so guarda dailyId) - resolvidos pelo caso de uso, pra UI mostrar o vinculo
 * "Semana X, Dia Y" sem precisar de uma 2a chamada.
 */
export interface NoteDto {
  id: string;
  /** Fase 63: nota de Daily OU de Projeto Semanal - exatamente um dos dois vem preenchido. */
  dailyId: string | null;
  weeklyProjectId: string | null;
  weekNumber: number;
  /** Nulo em nota de projeto (Fase 63). */
  dayNumber: number | null;
  /** Data da Daily; em nota de projeto, o dia em que a nota foi criada. */
  dailyDate: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ListNotesFilter {
  from?: string;
  to?: string;
  q?: string;
  tag?: string;
  /** Fase 57: so as notas dessa sessao (Daily) - e, se ela for um reforco, as do dia base dele (ver NoteDailyScope no backend). Preferir a `from`/`to`: a Date de uma Daily de reforco e o dia em que foi gerada, nao o dia base. */
  dailyId?: string;
}

/** Suporte Rápido de IA (Fase 32) - POST /api/study-assistant/ask. So o texto de resposta, sem Score/estrutura (nao e avaliacao). */
export interface StudyAssistantAnswerDto {
  answer: string;
}

/** Fase 119: perfil do tutor de leitura do curso - GET /api/courses/{id}/tutor (404 `tutor_indisponivel` = curso sem tutor). A persona do prompt nao sai da Api. */
export interface TutorProfileDto {
  courseId: string;
  courseName: string;
  name: string;
  /** Idioma da conversa (BCP-47, ex.: "pt-BR", "en-US"). */
  language: string;
  /** Idioma da voz do navegador; igual ao da conversa quando o perfil nao define outro. */
  voiceLanguage: string;
  accentColor: string | null;
  greeting: string | null;
}

/** Fase 119: POST /api/courses/{id}/tutor/chat - so o texto (a voz e do navegador). */
export interface TutorReplyDto {
  reply: string;
}

/** Fase 119: POST /api/courses/{id}/tutor/transcribe - a fala do aluno em texto, pra ele conferir antes de enviar. */
export interface TutorTranscriptDto {
  text: string;
}
