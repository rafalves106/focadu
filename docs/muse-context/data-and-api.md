# Focadu — modelo de dados, API e autenticação

> Fontes: `backend/src/Focadu.Domain/`, `backend/src/Focadu.Infrastructure/Persistence/FocaduDbContext.cs`,
> `backend/src/Focadu.Api/Program.cs`, `docs/arch/estado/07-superficie-da-api-focadu-api.md` e `14-autenticacao-fase-12.md`.
> Sem valores de configuração, chaves ou tokens.

## 1. Modelo de dados (tabelas do `FocaduDbContext`)

**Currículo compartilhado (autoria do admin, igual para todos):**

| Entidade | Papel |
|---|---|
| `Course` | curso: nome, status (Draft/Active/Archived), `StudyFormat`, `SessionsPerDay`, catálogo, tutor, `OnlyForCohorts` |
| `Monthly` / `CertificationCoverage` | módulo e certificações de mercado sugeridas |
| `WeeklyTemplate` | semana: número, título, enunciado e linguagens do Projeto Semanal |
| `DailyTemplate` | dia: número, título, alvos de aprendizagem (`LearningTarget`), laboratório (`LabConfig`) |
| `DailyActivity` | atividade do dia (tipo, modo de resposta, ordem, `IsBet`), com `QuizOption`, `WordMatchPair`, `RoleplayNode/Option`, `BridgeStep`, `TerminalMission` |
| `CuratedContent` | texto/vídeo de leitura; `BodyText` guarda o conteúdo |
| `Room`, `RoomTask`, `RoomFlag` | salas práticas |

**Progresso por usuário (criado na matrícula):**

| Entidade | Papel |
|---|---|
| `User` | e-mail, hash de senha, nome, `Interests`, `PreferredLanguages`, `Role`, `CohortId`, e-mail verificado, guias vistos |
| `Enrollment` | usuário × curso |
| `Weekly` / `Daily` | instâncias da semana e do dia (`Status` calculado, `IsReinforcement`, pontos de penalidade, `Date` só para exibição) |
| `ActivityResponse` | resposta de uma atividade: nota, aprovado, texto/transcrição, feedback da IA |
| `CodeStepProgress`, `CodeStepHint` | tentativas e dicas do passo de código |
| `WeeklyProject`, `WeeklyReinforcement`, `ModulePublication` | projeto semanal, reforço semanal, publicação do módulo |
| `RoomProgress`, `RoomTaskResult` | progresso nas salas |
| `Note`, `NotesReview` | anotações (com tags) e revisões por IA |
| `DayFeedback` | avaliação do dia pelo aluno |
| `PersonalizedAnalogy` | analogia por interesse (hoje desligada) |

**Gamificação e social:** `UserGemBalance`, `UserStreak`, `CosmeticItem`, `UserCosmeticInventory`,
`UserEquippedCosmetics`, `Referral`, `Squad`, `SquadMembership`, `SquadCheer`, `SquadJoinRequest`.

**Conta e operação:** `PasswordResetToken`, `EmailVerificationCode`, `SignupInvite`, `Cohort`,
`UserForgejoAccount`, `AiUsageRecord`, `AiModelPrice`, `AiUsageSettings`, `ScreenVisit`.

Regras que afetam quem lê ou escreve:

- `Daily` e `Weekly` de instância expõem número, título e atividades **como passagem direta do template**.
- Status do dia, ranking, badges e score são **calculados sob demanda**; não há coluna para eles.
- `Guid` é gerado no domínio. Enums são gravados como string.
- Datas de auditoria são UTC. `IClock.Today()` usa a hora local (`TZ=America/Sao_Paulo` em produção).

## 2. Autenticação e autorização

- Login (`POST /api/auth/login`) devolve **JWT em cookie `httpOnly`**, `SameSite=Lax`, `Secure` fora de
  desenvolvimento, validade de 7 dias. O token é lido **só do cookie** (`OnMessageReceived` em
  `Program.cs`); **o header `Authorization: Bearer` não é aceito**.
- **Não existe** chave de API, token pessoal, OAuth, client credentials nem escopos. Cada rota usa
  `RequireAuthorization()`; o `userId` vem da claim `sub` e todo recurso é filtrado pelo dono.
- Conta desativada pelo admin perde a sessão na hora (checagem no banco a cada chamada).
- Com `Signup:EmailVerification` ligada, a sessão só alcança `/auth/me` e as rotas do código até confirmar o e-mail (403 `email_nao_verificado`).
- Rotas `/api/admin/*` exigem papel Admin. Abertas: `/health`, `/api/features`, `/api/auth/*` (exceto `me` e e-mail).
- Limite de taxa por grupo: login (10/min), conta (10/15 min), IA (20/min); `RateLimit__Enabled=false` desliga.
- CORS só para origens configuradas, com `AllowCredentials`.
- Erros: `{ "error": "<codigo>", "message": "<texto>" }` (401 `nao_autenticado`, 401 `conta_desativada`, 403 `email_nao_verificado`).

**Consequência para o Muse:** hoje a única forma de acessar a API é **fingir ser o navegador** (logar e
reaproveitar o cookie). Isso serve para teste, mas não é um contrato de integração.

## 3. Endpoints do aluno (prefixo `/api`)

**Leitura (GET)**

| Rota | Retorna |
|---|---|
| `/auth/me`, `/features`, `/system/ai-status` | usuário atual, flags, saúde da IA |
| `/users/me/gamification` | Gems, ofensiva atual e maior, pausa, folga |
| `/users/me/study-calendar` | últimos 14 dias de estudo |
| `/users/me/badges`, `/users/me/referral` | badges, código de indicação |
| `/courses/available`, `/courses`, `/courses/{id}`, `/courses/{id}/curriculum` | catálogo e currículo |
| `/enrollments/me` | matrículas |
| `/today?courseId=` | a Daily atual (estado completo) |
| `/dailies/{id}`, `/dailies/{id}/warmup`, `/dailies/{id}/feedback` | estado do dia, aquecimento, feedback dado |
| `/weeklies/{id}`, `/weekly-templates/{id}`, `/weeklies/{id}/project/readme`, `/weeklies/{id}/publication/status` | semana, projeto, publicação |
| `/curated-content/{id}` | texto/vídeo de leitura |
| `/courses/{id}/ranking?scope=` | ranking (weekly, monthly, course) |
| `/courses/{id}/notes`, `/notes/tags`, `/notes/reviews` | caderninho |
| `/courses/{id}/rooms`, `/rooms/{id}`, `/rooms/{id}/environment` | salas |
| `/courses/{id}/tutor` | perfil do tutor |
| `/squads/me/ranking`, `/squads/me/hq`, `/squads/me/requests`, `/squads/requests/me` | squad |
| `/marketplace/catalog` | loja |

**Escrita (POST/PUT/DELETE)**

| Rota | Efeito |
|---|---|
| `POST /enrollments` | matricula em um curso |
| `POST /dailies/{id}/start`, `/complete` | inicia e conclui o dia |
| `POST /dailies/{id}/activities/{aid}/responses` (+ `/audio`, `/voice-text`, `/code`, `/code-hint`) | envia resposta; nota calculada no servidor |
| `PUT /dailies/{id}/feedback`, `PUT /dailies/{id}/code-repository` | feedback do dia, repositório do dia |
| `POST /dailies/{id}/notes`, `POST /weeklies/{id}/project/notes`, `PUT/DELETE /notes/{id}`, `POST /dailies/{id}/notes/review` | anotações |
| `POST /weeklies/{id}/project/language`, `/submit`, `/evaluate` | Projeto Semanal |
| `POST /weeklies/{id}/publication/draft`, `/submit` | post do LinkedIn |
| `POST /users/me/forgejo-token` | token do repositório de projeto |
| `PUT /users/me/profile`, `/squad-feed-privacy`, `POST /users/me/accept-terms`, `/guides/{key}/seen` | perfil e preferências |
| `POST /study-assistant/ask`, `/courses/{id}/tutor/chat`, `/tutor/transcribe` | IA conversacional |
| `/rooms/...` (máquina, flag, dica, voz) | salas |
| `/squads/*`, `/marketplace/*`, `/agent*` | social e loja |
| `POST /visits` | registra tela e aparelho (retenção) |

## 4. Endpoints de admin (`/api/admin/*`)

`overview`; `students` (listar, detalhar, editar, `password-reset`, `disable`, `enable`, `role`);
`students/{u}/courses/{c}/reset` (GET prévia e POST); `courses` (listar, criar, editar, `publish`,
`unpublish`, `revert-catalog`, `visibility`); `invites` (listar, criar, revogar); `cohorts` (listar,
detalhar, criar, editar, `archive`); `curation` (listar, `import/preview`, `import`) e
`courses/{c}/stale-days` (listar e apagar); `retention`; `ai-usage` (+ `students`, `students/{u}`,
`prices`, `limits`).

## 5. O que já pode ser lido e escrito por quem tem a sessão do aluno

- **Ler**: tudo o que o aluno vê (progresso, calendário, notas, ranking, currículo, texto das leituras,
  estado das atividades, feedback da IA em respostas já dadas).
- **Escrever**: respostas, anotações, perfil/interesses, feedback do dia, matrícula, projeto e
  publicação. Todas passam pelas mesmas regras (nota no servidor, cota diária, sequência por progresso).
- **Não dá para**: criar ou editar curso, dia ou atividade; mudar a ordem; pular o dia; alterar nota;
  agendar nada; receber eventos.

## 6. Escrita de conteúdo (fora da API do aluno)

- Arquivos: `secret/conteudo/<curso>/curso.json`, `recomendacao.json`, `semana-N/dia-N.json`,
  `semana-N/projeto.json`, `salas/<slug>/sala.json`. O `dia-N.json` tem `dayNumber`, `moldeVersion`,
  `newTerms`, `targets`, `curatedContents`, `activities`, `lab`.
- Importação: linha de comando `importar`, painel `/gestao/curacao` (`/api/admin/curation/*`) ou o
  workflow `publicar-conteudo.yml` (VM, dry-run, backup). O linter roda em Node (`NodeDayLinter.cs`).
- Aviso: o `CLAUDE.md` registra que importar com `--confirmar` pode apagar respostas de alunos.

## 7. Saídas externas

Groq (transcrição e avaliação), GitHub (commit de módulo), Forgejo (repositórios de projeto) e SMTP.
Não há webhook nem fila para sistemas de terceiros.
