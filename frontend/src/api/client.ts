import {
  COSMETIC_SLOT_NAMES,
  PROJECT_LANGUAGE_NAMES,
  PUBLICATION_PLATFORM_NAMES,
  type ApiErrorBody,
  type AiProviderStatusDto,
  type AvailableCourseDto,
  type CodeStepHintResponse,
  type CompleteDailyResult,
  type CosmeticSlot,
  type CourseCurriculumDto,
  type CourseDetailDto,
  type CourseSummaryDto,
  type CuratedContentDto,
  type DailyStateDto,
  type DayFeedbackDto,
  type SubmitDayFeedbackBody,
  type WarmupQuestionDto,
  type EnrollmentDto,
  type ForgotPasswordRequest,
  type GamificationSummaryDto,
  type ListNotesFilter,
  type LabRunPayload,
  type LoginRequest,
  type MarketplaceCatalogDto,
  type ModulePublicationDto,
  type NoteDto,
  type ProjectLanguage,
  type PublicationPlatform,
  type RankingResultDto,
  type RankingScope,
  type ReferralInfoDto,
  type RegisterRequest,
  type ResetPasswordRequest,
  type NotesReviewDto,
  type NotesReviewsDto,
  type SquadDto,
  type SquadJoinRequestDto,
  type SquadJoinRequestsDto,
  type SquadRankingResultDto,
  type SquadHqDto,
  type SquadCheerResultDto,
  type StudyCalendarDto,
  type IntegrationTokenDto,
  type IntegrationScope,
  type CreatedIntegrationTokenDto,
  type StudyAssistantAnswerDto,
  type TutorProfileDto,
  type TutorReplyDto,
  type TutorTranscriptDto,
  type SubmitActivityResponseResult,
  type UserBadgesDto,
  type UserDto,
  type SignupStatusDto,
  type EmailVerificationStatusDto,
  type WeeklyDetailDto,
  type WeeklyProjectDto,
  type ForgejoTokenDto,
  type WeeklyProjectReadmeDto,
  type WeeklyTemplateDetailDto,
} from './types';

export const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5282';

// Fase 10: timeout padrao de 10s (sugerido no prompt) - alto o suficiente pra nao disparar em
// requisicoes normais, baixo o suficiente pra nao deixar a TimeoutError demorar pra aparecer.
// VoiceSummary e excecao: o endpoint de audio transcreve (Groq Whisper) e avalia (Groq chat
// completion, desde a Fase 42 em 2 chamadas sequenciais - correcao de transcricao + nota, ver
// GroqContentEvaluationService) em sequencia no backend - o timeout do cliente aqui precisa ser
// maior que o pior caso de tudo isso somado (transcricao + as 2 chamadas de avaliacao, cada uma
// com ate 3 tentativas de retry - ver DependencyInjection.cs pro calculo, ~85s), senao a
// TimeoutError apareceria antes do backend ter chance de responder de verdade.
const DEFAULT_TIMEOUT_MS = 10_000;
const VOICE_SUMMARY_TIMEOUT_MS = 95_000;
// Fase 27b: submeter o projeto agora avalia na hora (GitHub fetch + 1 chamada Groq, sequencial no
// backend, ver SubmitWeeklyProjectUseCase/EvaluateWeeklyProjectUseCase) - mesmo motivo do timeout
// de VoiceSummary acima, so um pouco mais curto (1 chamada Groq sem retry, nao 2). Falha na
// avaliacao (incluindo timeout do lado do servidor) nunca falha a submissao em si - o pior caso
// aqui e a TimeoutError aparecer sem a nota, nao a URL deixar de ser salva.
const WEEKLY_PROJECT_SUBMIT_TIMEOUT_MS = 45_000;
// Suporte Rapido de IA (Fase 32): 1 chamada Groq sem retry no backend (mesmo timeout padrao de
// 60s do GroqDefaultTimeout, ver DependencyInjection.cs) - mesma logica de WEEKLY_PROJECT_SUBMIT
// acima (um pouco mais curto que o server, Groq normalmente responde bem antes disso).
const STUDY_ASSISTANT_TIMEOUT_MS = 45_000;
// Fase 119: tutor de leitura - chat curto (mesma ordem do Suporte Rapido) e transcricao do audio da pergunta.
const TUTOR_TIMEOUT_MS = 45_000;
// Espelha AskStudyAssistantUseCase.MaxHistoryMessages (backend) - o backend clampa de qualquer
// jeito, isso aqui so evita crescer o payload indefinidamente numa conversa longa na mesma tela.
const STUDY_ASSISTANT_MAX_HISTORY = 8;

/** Erro de Api com o mesmo { error, message } que Focadu.Api.ErrorHandling.ApiExceptionHandler sempre devolve. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Fase 22: interceptor central de sessao expirada (docs/ARQUITETURA.md, "O que uma proxima fase
// provavelmente precisa saber") - `request()` roda fora da arvore React, entao nao pode chamar
// useAuth()/setState direto. AuthProvider se registra aqui (useEffect no mount) pra saber quando
// mostrar o SessionExpiredModal; um simples callback modulo-level basta, sem pub-sub de verdade -
// so existe 1 assinante possivel (o Provider raiz).
let sessionExpiredHandler: (() => void) | null = null;
export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

export async function request<T>(
  path: string,
  init?: RequestInit & {
    timeoutMs?: number;
    // GET /api/auth/me no boot (AuthContext.tsx) e o UNICO caller onde um 401 e o caminho
    // ESPERADO ("ninguem logado ainda") - sem esta flag, o mount do AuthProvider mostraria o
    // modal de sessao expirada pra todo mundo que nunca logou.
    skipAuthRedirect?: boolean;
  },
): Promise<T> {
  // FormData (upload de audio) nunca leva Content-Type manual - o navegador define o boundary
  // do multipart sozinho; forcar 'application/json' aqui quebraria o parsing no backend.
  const isFormData = init?.body instanceof FormData;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    // Fase 12: sessao vai por cookie httpOnly (nunca por header) - sem isso o navegador nunca
    // manda o cookie "focadu_auth" de volta pra Api, mesmo ja autenticado.
    credentials: 'include',
    signal: AbortSignal.timeout(init?.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    headers: isFormData ? init?.headers : { 'Content-Type': 'application/json', ...init?.headers },
  });

  if (!res.ok) {
    const body: ApiErrorBody | null = await res.json().catch(() => null);
    // "nao_autenticado" e o codigo que JwtBearerEvents.OnChallenge escreve (Program.cs) pra
    // qualquer request sem cookie valido/expirado - dispara o modal global, mas o ApiError ainda
    // e lancado normalmente logo abaixo: quem chamou continua tratando a falha como sempre tratou
    // (useApiResource.error, catch local no meio de uma resposta, etc) - nada aqui engole a
    // excecao nem mexe em estado de tela alheio, o modal so aparece por cima, sem desmontar nada.
    // Fase 97: conta desativada pelo admin tem a sessao derrubada na hora (401 `conta_desativada`) - mesmo modal de sessao encerrada.
    if (res.status === 401 && (body?.error === 'nao_autenticado' || body?.error === 'conta_desativada') && !init?.skipAuthRedirect) {
      sessionExpiredHandler?.();
    }
    // Fase 93: sessao de quem ainda nao confirmou o e-mail - toda rota fora a de confirmar responde 403.
    if (res.status === 403 && body?.error === 'email_nao_verificado' && window.location.pathname !== '/confirmar-email') {
      window.location.assign('/confirmar-email');
    }
    throw new ApiError(res.status, body?.error ?? 'erro_desconhecido', body?.message ?? res.statusText);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// Qual campo e usado depende do tipo (e, pro Cloze, do AnswerMode) da atividade - ver
// SubmitActivityResponseUseCase.ResolveScore no backend. Nao ha mais campo Score: desde a Fase 4
// o backend calcula o Score de todo tipo de atividade, nunca aceita pronto do cliente.
export interface SubmitActivityResponseBody {
  selectedOptionId?: string;
  selectedRoleplayNodeId?: string;
  transcript?: string;
  justification?: string;
  aiFeedback?: string;
  /** WordMatch (Fase 23): TODOS os pares da atividade de uma vez - chave = termId, valor = definitionId escolhido. */
  wordMatchMatches?: Record<string, string>;
}

/** Suporte Rapido de IA (Fase 33) - um turno anterior do chat local (ver StudyAssistantWidget.tsx). */
export interface StudyAssistantHistoryItem {
  fromUser: boolean;
  content: string;
}

export const api = {
  // courseId (tela de start com varios cursos): a Daily de hoje daquela matricula - a cota diaria e por curso.
  getToday: (courseId?: string) =>
    request<DailyStateDto>(courseId ? `/api/today?courseId=${encodeURIComponent(courseId)}` : '/api/today'),
  getCourses: () => request<CourseSummaryDto[]>('/api/courses'),
  getCourse: (courseId: string) => request<CourseDetailDto>(`/api/courses/${courseId}`),
  // Ranking (Fase 16) - Score de Estudo, por Course.
  getCourseRanking: (courseId: string, scope: RankingScope) =>
    request<RankingResultDto>(`/api/courses/${courseId}/ranking?scope=${scope}`),
  // Curriculo sem exigir matricula (Fase 13b) - so `/admin/conteudo` usa estes dois.
  getCourseCurriculum: (courseId: string) => request<CourseCurriculumDto>(`/api/courses/${courseId}/curriculum`),
  getWeeklyTemplate: (id: string) => request<WeeklyTemplateDetailDto>(`/api/weekly-templates/${id}`),
  getWeekly: (weeklyId: string) => request<WeeklyDetailDto>(`/api/weeklies/${weeklyId}`),
  getDaily: (dailyId: string) => request<DailyStateDto>(`/api/dailies/${dailyId}`),
  getCuratedContent: (id: string) => request<CuratedContentDto>(`/api/curated-content/${id}`),
  startDaily: (dailyId: string) => request<DailyStateDto>(`/api/dailies/${dailyId}/start`, { method: 'POST' }),
  completeDaily: (dailyId: string) =>
    request<CompleteDailyResult>(`/api/dailies/${dailyId}/complete`, { method: 'POST' }),
  // Aquecimento (molde v1): 2 perguntas de dias anteriores, sob demanda; lista vazia no primeiro dia.
  getWarmup: (dailyId: string) => request<WarmupQuestionDto[]>(`/api/dailies/${dailyId}/warmup`),
  // Feedback do dia: so depois de concluir o dia. GET = 404 feedback_nao_encontrado enquanto nao avaliou.
  getDayFeedback: (dailyId: string) => request<DayFeedbackDto>(`/api/dailies/${dailyId}/feedback`),
  submitDayFeedback: (dailyId: string, body: SubmitDayFeedbackBody) =>
    request<DayFeedbackDto>(`/api/dailies/${dailyId}/feedback`, { method: 'PUT', body: JSON.stringify(body) }),
  submitActivityResponse: (dailyId: string, activityId: string, body: SubmitActivityResponseBody) =>
    request<SubmitActivityResponseResult>(`/api/dailies/${dailyId}/activities/${activityId}/responses`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  // VoiceSummary (Fase 5): endpoint separado do texto porque o corpo e binario (multipart/
  // form-data) - o backend transcreve e avalia por IA, Score nunca vem do cliente.
  submitVoiceSummaryResponse: (dailyId: string, activityId: string, audioBlob: Blob) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    return request<SubmitActivityResponseResult>(
      `/api/dailies/${dailyId}/activities/${activityId}/responses/audio`,
      { method: 'POST', body: formData, timeoutMs: VOICE_SUMMARY_TIMEOUT_MS },
    );
  },
  // Resposta digitada na atividade de voz (alternativa ao audio): mesma avaliacao, sem transcricao.
  submitVoiceSummaryText: (dailyId: string, activityId: string, text: string) =>
    request<SubmitActivityResponseResult>(`/api/dailies/${dailyId}/activities/${activityId}/responses/voice-text`, {
      method: 'POST',
      body: JSON.stringify({ text }),
      timeoutMs: VOICE_SUMMARY_TIMEOUT_MS,
    }),
  // Passo de codigo da ponte (Fase 79): codigo do passo + saida do terminal, conferidos pela IA.
  // Fase 86: passo que roda no laboratorio manda `labRun` (saida do laboratorio) no lugar da saida colada.
  submitCodeStepResponse: (dailyId: string, activityId: string, code: string, output: string, labRun?: LabRunPayload) =>
    request<SubmitActivityResponseResult>(`/api/dailies/${dailyId}/activities/${activityId}/responses/code`, {
      method: 'POST',
      body: JSON.stringify(labRun ? { code, labRun } : { code, output }),
      // Mesma chamada unica ao Groq (60s no backend) da revisao do Caderninho.
      timeoutMs: 65_000,
    }),
  // Fase 86: dica da Focada num passo com laboratorio - tres blocos, nao e tentativa, 3 por passo.
  requestCodeStepHint: (dailyId: string, activityId: string, code: string, labRun?: LabRunPayload) =>
    request<CodeStepHintResponse>(`/api/dailies/${dailyId}/activities/${activityId}/code-hint`, {
      method: 'POST',
      body: JSON.stringify({ code, labRun }),
      timeoutMs: 65_000,
    }),
  // Fase 79: repositorio do script da ponte (opcional) - vazio desliga.
  linkDailyCodeRepository: (dailyId: string, url: string) =>
    request<DailyStateDto>(`/api/dailies/${dailyId}/code-repository`, { method: 'PUT', body: JSON.stringify({ url }) }),
  // Autoria de conteudo curado (Fase 6) - unico tipo de conteudo com endpoint de escrita, ver
  // Projeto semanal (Fase 7): unica escrita do aluno sobre WeeklyProject - Status vira Submitted no dominio (WeeklyProject.Submit).
  submitWeeklyProject: (weeklyId: string, submissionUrl: string) =>
    request<WeeklyProjectDto>(`/api/weeklies/${weeklyId}/project/submit`, {
      method: 'POST',
      body: JSON.stringify({ submissionUrl }),
      timeoutMs: WEEKLY_PROJECT_SUBMIT_TIMEOUT_MS,
    }),
  // Fase 59 (piloto Semana 1): escolha definitiva da linguagem do projeto - so quando
  // WeeklyProjectDto.languageStep e NeedsChoice. Faz o fork de verdade no Forgejo antes de
  // responder, por isso o timeout mais alto (mesma familia do submit acima).
  chooseWeeklyProjectLanguage: (weeklyId: string, language: ProjectLanguage) =>
    request<WeeklyProjectDto>(`/api/weeklies/${weeklyId}/project/language`, {
      method: 'POST',
      body: JSON.stringify({ language: PROJECT_LANGUAGE_NAMES[language] }),
      timeoutMs: WEEKLY_PROJECT_SUBMIT_TIMEOUT_MS,
    }),
  // Fase 60: gera um token novo do Forgejo e revoga o anterior - o valor so vem nesta resposta.
  generateForgejoToken: () => request<ForgejoTokenDto>('/api/users/me/forgejo-token', { method: 'POST' }),
  // Fase 100b: README do fork do aluno (o enunciado do projeto), lido pelo backend - o fork e privado.
  getWeeklyProjectReadme: (weeklyId: string) => request<WeeklyProjectReadmeDto>(`/api/weeklies/${weeklyId}/project/readme`),
  // Publicacao publica do modulo (Fase 11) - prova de aprendizado exigida ao completar uma Weekly.
  getPublicationStatus: (weeklyId: string) => request<ModulePublicationDto>(`/api/weeklies/${weeklyId}/publication/status`),
  generateLinkedInDraft: (weeklyId: string) =>
    request<ModulePublicationDto>(`/api/weeklies/${weeklyId}/publication/draft`, { method: 'POST' }),
  submitPublication: (weeklyId: string, platform: PublicationPlatform, url: string) =>
    request<ModulePublicationDto>(`/api/weeklies/${weeklyId}/publication/submit`, {
      method: 'POST',
      body: JSON.stringify({ platform: PUBLICATION_PLATFORM_NAMES[platform], url }),
    }),
  // Autenticacao (Fase 12) - sessao via cookie httpOnly setado pela Api; nenhum destes devolve
  // um token pro cliente guardar, so o UserDto.
  register: (data: RegisterRequest) => request<UserDto>('/api/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: LoginRequest) => request<UserDto>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  // Redefinicao de senha (Fase 41) - nenhuma das duas cria sessao, entao nao passam pelo AuthContext.
  forgotPassword: (data: ForgotPasswordRequest) => request<void>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data: ResetPasswordRequest) => request<void>('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  // skipAuthRedirect: 401 aqui e o caminho ESPERADO "ninguem logado ainda" (ver AuthContext.tsx),
  // nunca sessao expirada de verdade - nao deve disparar o modal global.
  getCurrentUser: () => request<UserDto>('/api/auth/me', { skipAuthRedirect: true }),
  // Fase 93: cadastro so com convite e confirmacao de e-mail.
  getSignupStatus: () => request<SignupStatusDto>('/api/auth/signup-status'),
  sendEmailVerification: (force: boolean) =>
    request<EmailVerificationStatusDto>('/api/auth/email-verification/send', { method: 'POST', body: JSON.stringify({ force }) }),
  confirmEmailVerification: (code: string) =>
    request<UserDto>('/api/auth/email-verification/confirm', { method: 'POST', body: JSON.stringify({ code }) }),
  // Onboarding (Fase 13b) - Entrevista de Perfil + Selecao de Curso. preferredLanguages (Fase 59):
  // sempre mandado por inteiro (substitui a lista, mesmo principio de interests) - o unico chamador
  // (ProfileInterviewPage) sempre sabe a selecao atual, nunca precisa do "nulo = nao mexe" que o
  // backend aceita pra outros clientes futuros.
  completeProfile: (interests: string[], additionalNotes: string | null, preferredLanguages: ProjectLanguage[]) =>
    request<UserDto>('/api/users/me/profile', {
      method: 'PUT',
      body: JSON.stringify({ interests, additionalNotes, preferredLanguages: preferredLanguages.map((l) => PROJECT_LANGUAGE_NAMES[l]) }),
    }),
  getAvailableCourses: () => request<AvailableCourseDto[]>('/api/courses/available'),
  getMyEnrollments: () => request<EnrollmentDto[]>('/api/enrollments/me'),
  createEnrollment: (courseId: string) =>
    request<EnrollmentDto>('/api/enrollments', { method: 'POST', body: JSON.stringify({ courseId }) }),
  // Gamificacao (Fase 14) - Gems + Streak.
  getGamification: () => request<GamificationSummaryDto>('/api/users/me/gamification'),
  // Fase 10 (retomada): fecha o modal "Streak Perdido" pro backend - streakJustBroken volta false
  // na proxima leitura, ate a proxima quebra de verdade.
  acknowledgeStreakBreak: () => request<void>('/api/users/me/gamification/streak/acknowledge-broken', { method: 'PUT' }),
  // Troféus/Badges + Indicação (Fase 17) - calculados sob demanda no backend.
  getUserBadges: () => request<UserBadgesDto>('/api/users/me/badges'),
  acceptTerms: (version: string) => request<UserDto>('/api/users/me/accept-terms', { method: 'POST', body: JSON.stringify({ version }) }),
  getReferralInfo: () => request<ReferralInfoDto>('/api/users/me/referral'),
  // Squad (Fase 24) - so owner/member, sem aprovacao (quem tem o joinCode entra direto).
  createSquad: (name: string) => request<SquadDto>('/api/squads', { method: 'POST', body: JSON.stringify({ name }) }),
  // Fase 77: o codigo de convite vira um pedido que o lider/colider aceita.
  joinSquad: (joinCode: string) => request<SquadJoinRequestDto>('/api/squads/join', { method: 'POST', body: JSON.stringify({ joinCode }) }),
  getMySquadJoinRequest: async () => (await request<SquadJoinRequestDto | undefined>('/api/squads/requests/me')) ?? null,
  cancelMySquadJoinRequest: () => request<void>('/api/squads/requests/me', { method: 'DELETE' }),
  getSquadJoinRequests: () => request<SquadJoinRequestsDto>('/api/squads/me/requests'),
  getSquadJoinRequestCount: () => request<{ count: number }>('/api/squads/me/requests/count'),
  decideSquadJoinRequest: (requestId: string, action: 'accept' | 'reject' | 'undo-reject') =>
    request<void>(`/api/squads/me/requests/${requestId}/${action}`, { method: 'POST' }),
  // Mesma rota serve "sair" (userId = o proprio usuario) e "remover" (dono removendo outro membro) - ver Program.cs.
  leaveSquad: (userId: string) => request<void>(`/api/squads/members/${userId}`, { method: 'DELETE' }),
  removeSquadMember: (userId: string) => request<void>(`/api/squads/members/${userId}`, { method: 'DELETE' }),
  // Co-Leader (Fase 24b) - o Owner promove/rebaixa; herda a lideranca se o Owner sair.
  promoteSquadCoLeader: (userId: string) => request<void>(`/api/squads/co-leader/${userId}`, { method: 'PUT' }),
  clearSquadCoLeader: () => request<void>('/api/squads/co-leader', { method: 'DELETE' }),
  // `courseId` (01/10/2026): so aquele curso no score de cada membro; sem ele, todos os cursos somados.
  getSquadRanking: (scope: RankingScope, page = 1, courseId: string | null = null) =>
    request<SquadRankingResultDto>(`/api/squads/me/ranking?scope=${scope}&page=${page}${courseId ? `&courseId=${courseId}` : ''}`),
  // QG do Squad (Fase 72) - cabecalho, escalacao, meta da semana e feed; 404 squad_nao_encontrado = sem squad.
  getSquadHq: () => request<SquadHqDto>('/api/squads/me/hq'),
  // GG numa atividade do feed - toggle (dar de novo tira).
  toggleSquadCheer: (activityKey: string) =>
    request<SquadCheerResultDto>('/api/squads/me/cheers', { method: 'POST', body: JSON.stringify({ activityKey }) }),
  // Perfil (Fase 72): ultimos 14 dias de estudo + ultima sessao.
  getStudyCalendar: () => request<StudyCalendarDto>('/api/users/me/study-calendar'),
  // Fase 121: token de integracao (so com a sessao; o segredo sai uma unica vez, na criacao).
  listIntegrationTokens: () => request<IntegrationTokenDto[]>('/api/users/me/integration-tokens'),
  createIntegrationToken: (name: string, scopes: IntegrationScope[], expiresInDays: number) =>
    request<CreatedIntegrationTokenDto>('/api/users/me/integration-tokens', { method: 'POST', body: JSON.stringify({ name, scopes, expiresInDays }) }),
  revokeIntegrationToken: (id: string) => request<void>(`/api/users/me/integration-tokens/${id}`, { method: 'DELETE' }),
  // Configuracoes (Fase 72): esconder as proprias notas no feed do squad. Devolve o usuario atualizado.
  updateSquadFeedPrivacy: (hideScores: boolean) =>
    request<UserDto>('/api/users/me/squad-feed-privacy', { method: 'PUT', body: JSON.stringify({ hideScores }) }),
  // Guia das telas (Fase 75): marca o tour do app ou a 1a visita a uma tela como vistos. Devolve o usuario atualizado.
  markGuideSeen: (key: string) => request<UserDto>(`/api/users/me/guides/${encodeURIComponent(key)}/seen`, { method: 'POST' }),
  // Marketplace de Cosméticos (Fase 17) - toda ação (compra/equipar/desequipar) devolve o
  // catálogo inteiro recalculado, mesmo shape do GET.
  getMarketplaceCatalog: () => request<MarketplaceCatalogDto>('/api/marketplace/catalog'),
  purchaseCosmeticItem: (itemId: string) =>
    request<MarketplaceCatalogDto>('/api/marketplace/purchase', { method: 'POST', body: JSON.stringify({ itemId }) }),
  equipCosmetic: (itemId: string) =>
    request<MarketplaceCatalogDto>('/api/marketplace/equip', { method: 'POST', body: JSON.stringify({ itemId }) }),
  unequipCosmetic: (slot: CosmeticSlot) =>
    request<MarketplaceCatalogDto>('/api/marketplace/unequip', {
      method: 'POST',
      body: JSON.stringify({ slot: COSMETIC_SLOT_NAMES[slot] }),
    }),
  // Agente em pixel art (Fase 71) - mesmo retorno do marketplace (catalogo recalculado).
  createAgent: (skinTone: number, hairCode: string | null) =>
    request<MarketplaceCatalogDto>('/api/agent', { method: 'POST', body: JSON.stringify({ skinTone, hairCode }) }),
  updateAgentSkinTone: (skinTone: number) =>
    request<MarketplaceCatalogDto>('/api/agent/skin', { method: 'PUT', body: JSON.stringify({ skinTone }) }),
  // Status de IA (Fase 28) - desde a Fase 109, ponto no avatar do agente e linha nas Configuracoes.
  getAiProviderStatus: () => request<AiProviderStatusDto[]>('/api/system/ai-status'),
  // Caderninho de Anotacoes (Fase 29) - painel de captura rapida na Daily + aba "Caderninho" no Course.
  createNote: (dailyId: string, content: string, tags: string[]) =>
    request<NoteDto>(`/api/dailies/${dailyId}/notes`, { method: 'POST', body: JSON.stringify({ content, tags }) }),
  // Fase 63: "Anotação rápida" da tela do Projeto Semanal - nota presa ao projeto, nao a uma Daily.
  createWeeklyProjectNote: (weeklyId: string, content: string, tags: string[]) =>
    request<NoteDto>(`/api/weeklies/${weeklyId}/project/notes`, { method: 'POST', body: JSON.stringify({ content, tags }) }),
  updateNote: (noteId: string, content: string, tags: string[]) =>
    request<NoteDto>(`/api/notes/${noteId}`, { method: 'PUT', body: JSON.stringify({ content, tags }) }),
  deleteNote: (noteId: string) => request<void>(`/api/notes/${noteId}`, { method: 'DELETE' }),
  listNotes: (courseId: string, filter: ListNotesFilter = {}) => {
    const params = new URLSearchParams();
    if (filter.from) params.set('from', filter.from);
    if (filter.to) params.set('to', filter.to);
    if (filter.q) params.set('q', filter.q);
    if (filter.tag) params.set('tag', filter.tag);
    if (filter.dailyId) params.set('dailyId', filter.dailyId);
    const query = params.toString();
    return request<NoteDto[]>(`/api/courses/${courseId}/notes${query ? `?${query}` : ''}`);
  },
  listNoteTags: (courseId: string) => request<string[]>(`/api/courses/${courseId}/notes/tags`),
  // Fase 78: revisao por IA das notas de um dia (Caderninho) - chamada a IA, pode levar alguns segundos.
  reviewDailyNotes: (dailyId: string) => request<NotesReviewDto>(`/api/dailies/${dailyId}/notes/review`, { method: 'POST', timeoutMs: 60_000 }),
  listNotesReviews: (courseId: string) => request<NotesReviewsDto>(`/api/courses/${courseId}/notes/reviews`),
  // Suporte Rapido de IA (Fase 32, historico curto na Fase 33 - ver AskStudyAssistantUseCase.
  // MaxHistoryMessages) - botao flutuante durante a sessao (QuickQuestionOrb). `context` e o que ja
  // esta na tela (ver lib/studyAssistantContext.ts), null quando nao ha nenhum disponivel. `history`
  // e o transcript local do painel ANTES da pergunta atual (ver StudyAssistantWidget.tsx) - o
  // backend clampa pras ultimas trocas, aqui so evita mandar um payload crescente sem necessidade.
  askStudyAssistant: (question: string, context: string | null, history: StudyAssistantHistoryItem[], codeBridge = false, courseId: string | null = null) =>
    request<StudyAssistantAnswerDto>('/api/study-assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, context, history: history.slice(-STUDY_ASSISTANT_MAX_HISTORY), codeBridge, courseId }),
      timeoutMs: STUDY_ASSISTANT_TIMEOUT_MS,
    }),
  // Tutor de leitura (Fase 119): perfil por curso (404 = sem tutor), conversa sobre o texto lido e a pergunta falada virando texto.
  getTutorProfile: (courseId: string) => request<TutorProfileDto>(`/api/courses/${courseId}/tutor`),
  tutorChat: (courseId: string, message: string, context: string | null, history: StudyAssistantHistoryItem[]) =>
    request<TutorReplyDto>(`/api/courses/${courseId}/tutor/chat`, {
      method: 'POST',
      body: JSON.stringify({ message, context, history: history.slice(-STUDY_ASSISTANT_MAX_HISTORY) }),
      timeoutMs: TUTOR_TIMEOUT_MS,
    }),
  tutorTranscribe: (courseId: string, audio: Blob) => {
    const formData = new FormData();
    formData.append('audio', audio, 'pergunta.webm');
    return request<TutorTranscriptDto>(`/api/courses/${courseId}/tutor/transcribe`, { method: 'POST', body: formData, timeoutMs: TUTOR_TIMEOUT_MS });
  },
};
