# Focadu — inventário do que já existe

> Baseado no código (endpoints em `backend/src/Focadu.Api/Program.cs`, entidades em
> `backend/src/Focadu.Domain/`, telas em `frontend/src/main.tsx` e `frontend/src/routes/`).
> Não verifiquei o app rodando: nada aqui foi testado ao vivo. O `CLAUDE.md` já avisa que a Fase 119
> (tutor de voz) e partes da Fase 118 (dia prático) não foram vistas no navegador.

## 1. Conta e acesso

| Recurso | Evidência |
|---|---|
| Registro, login, logout, "esqueci a senha", redefinir senha | `POST /api/auth/register`, `login`, `logout`, `forgot-password`, `reset-password` |
| Cadastro só por convite de tester (chave `Signup:InviteOnly`) e confirmação de e-mail por código de 6 dígitos (`Signup:EmailVerification`) | `GET /api/auth/signup-status`, `POST /api/auth/email-verification/send` e `/confirm`; `SignupInvite.cs`, `EmailVerificationCode.cs` |
| Termos e privacidade, com aceite | `POST /api/users/me/accept-terms`; rotas `/termos`, `/privacidade`, `/aceite` |
| Perfil por entrevista: interesses, linguagens preferidas (Python/JavaScript), notas livres | `PUT /api/users/me/profile`; `User.CompleteProfile`; `/onboarding/perfil` |
| Guia das telas com tour (estado salvo no servidor) | `POST /api/users/me/guides/{key}/seen`; `frontend/src/lib/guiaTelas.ts` |
| Privacidade do feed do squad (esconder notas) | `PUT /api/users/me/squad-feed-privacy` |
| Código de indicação (referral) | `GET /api/users/me/referral`; `Referral.cs` |
| Limite de taxa por grupo (login, conta, IA) | `backend/src/Focadu.Api/RateLimiting.cs` |

## 2. Cursos e matrícula

| Recurso | Evidência |
|---|---|
| Catálogo de cursos disponíveis, detalhe, currículo (módulos/semanas/dias) | `GET /api/courses/available`, `/courses`, `/courses/{id}`, `/courses/{id}/curriculum` |
| Matrícula (cria Weeklies e Dailies de instância) e lista das minhas matrículas | `POST /api/enrollments`, `GET /api/enrollments/me` |
| Cursos livres, sem trava, com recomendação de pré-requisitos | `Course.RecommendedBefore`, `PreparesText`; `recomendacao.json` por curso |
| Três formatos de estudo: `Daily` (1 dia por vez), `Sessions` (várias sessões por dia, com cota e sala travando a seguinte) e `Lessons` (aulas soltas, sem "Dia N") | `StudyFormat.cs`, `Course.SessionsPerDay` (máx. 6), `SessionRules.cs` |
| Cursos "só pra turmas" e turmas com convite próprio | `Course.OnlyForCohorts`, `Cohort.cs`, `CourseViewer.cs` |
| Perfil de tutor por curso (nome, persona, idioma, voz, cor, saudação) | `Course.Tutor*`, `TutorProfile.cs`, bloco `"tutor"` do `curso.json` |

## 3. Estudo diário (Daily)

Tipos de atividade (`ActivityType.cs`): **Quiz, WordMatch (ligar), Cloze (lacuna), Roleplay,
VoiceSummary (conversa por voz), Reading, Video, CodeStep (passo de código), TerminalMission,
Parsons (ordenar linhas)**.

| Recurso | Evidência |
|---|---|
| "Hoje": resolve a Daily atual (em andamento, ou a próxima não concluída por progresso) | `GET /api/today?courseId=`; `GetTodayUseCase`, `DailySequencing` |
| Iniciar/retomar, ler estado, concluir | `POST /dailies/{id}/start`, `GET /dailies/{id}`, `POST /dailies/{id}/complete` |
| Enviar resposta: texto/opção, áudio (Whisper), texto de voz, código | `POST /dailies/{id}/activities/{aid}/responses` e `/audio`, `/voice-text`, `/code` |
| Dica da IA em passo de código | `POST .../code-hint`; `CodeStepHint.cs` |
| Vincular repositório de código ao dia | `PUT /dailies/{id}/code-repository` |
| Aquecimento do dia | `GET /dailies/{id}/warmup` |
| Feedback do aluno sobre o dia (clareza, onde travou) | `PUT/GET /dailies/{id}/feedback`; `DayFeedback.cs` |
| Conteúdo curado (leitura/vídeo) | `GET /api/curated-content/{id}` |
| Reforço diário (3 pontos de penalidade abrem uma Daily de reforço) e semanal (2 dias fracos) | `EvaluationPolicy.cs`, `WeeklyReinforcement.cs` |
| Aposta que não conta erro (curso em sessões) e voz de recuperação | `DailyActivity.IsBet`, `retomaSessao` (Fase 115) |
| Ponte "code comigo" e ponte intercalada com editor fixo | `Daily.BridgeFormat`; `frontend/src/components/bridge/` |
| Laboratório de código no navegador (Python, JS, Bash, SQL) e missões de terminal | `frontend/src/lab/`, `LabConfig.cs`, `TerminalMission.cs` |

**Pontuação** (`EvaluationPolicy.cs`): aprovação com nota ≥ 80; pesos na média do dia — voz 2,0,
roleplay 1,5, cloze 1,5, demais 1,0; leitura e vídeo ficam fora da nota. Nota da semana =
0,7 × média das Dailies + 0,3 × nota do Projeto Semanal.

## 4. Projeto Semanal e publicação

| Recurso | Evidência |
|---|---|
| Detalhe da semana, template, README do projeto | `GET /weeklies/{id}`, `/weekly-templates/{id}`, `/weeklies/{id}/project/readme` |
| Escolher linguagem, submeter, avaliar por IA | `POST .../project/language`, `/submit`, `/evaluate` |
| Conta e token no Forgejo interno (repositório do projeto) | `POST /users/me/forgejo-token`; `UserForgejoAccount.cs`; `ForgejoService.cs` |
| Rascunho de post pro LinkedIn, status e envio da publicação | `POST .../publication/draft`, `GET .../publication/status`, `POST .../publication/submit`; `ModulePublication.cs` |
| Validação do post do LinkedIn | só estrutural (formato da URL), segundo o `CLAUDE.md` |
| Imagem de conclusão da semana | `frontend/src/lib/weekCompletionImage.ts` |
| Commit de resumo do módulo no GitHub | `GitHubService.cs` (o `GITHUB_TOKEN` fica em branco em produção por decisão do dono) |

## 5. Gamificação e social

| Recurso | Evidência |
|---|---|
| Gems (Daily +1, Weekly +5, Monthly +30, com teto mensal 20/20/30; bônus de superação +2) | `UserGemBalance.cs` |
| Ofensiva (streak), folga móvel, pausa durante o Projeto Semanal, calendário dos últimos 14 dias | `GET /users/me/gamification`, `PUT .../streak/acknowledge-broken`, `GET /users/me/study-calendar` |
| Badges: `streak_7`, `streak_30`, `easy_weekly`, `embaixador`, `founder` | `GetUserBadgesUseCase.cs` |
| Ranking por curso (escopos weekly, monthly, course) | `GET /courses/{id}/ranking` |
| Squads: criar, entrar por código, pedidos de entrada, remover, colíder, ranking, QG e "cheers" | rotas `/squads/*`; `Squad*.cs` |
| Loja: catálogo, comprar, equipar, desequipar cosméticos; criar agente e tom de pele | `/marketplace/*`, `POST /agent`, `PUT /agent/skin` |
| Certificações de mercado sugeridas por módulo | `CertificationCoverage.cs`; `frontend/src/routes/CertificationsPage.tsx` |

## 6. IA para o aluno

| Recurso | Evidência |
|---|---|
| Avaliação de resumo falado (2 chamadas: corrige transcrição, depois nota) | `GroqContentEvaluationService.cs`, `GroqAudioTranscriptionService.cs` |
| Assistente de estudo (chat rápido com contexto da tela) | `POST /api/study-assistant/ask`; `GroqStudyAssistantService.cs` |
| Tutor de leitura por voz, por curso (chat e transcrição) | `GET /courses/{id}/tutor`, `POST .../tutor/chat`, `.../tutor/transcribe` |
| Revisão do caderninho por IA | `POST /dailies/{id}/notes/review`, `GET /courses/{id}/notes/reviews` |
| Analogia "Pra você" por interesses | existe (`GroqAnalogyGenerationService.cs`), mas **desligada por flag** (`Personalization:AnalogiesEnabled`, `GET /api/features`) |
| Avaliação de passo de código, dica de código, avaliação de Projeto Semanal, rascunho de LinkedIn | `GroqCodeStep*Service.cs`, `GroqProjectEvaluationService.cs`, `GroqDraftGenerationService.cs` |
| Status do provedor de IA | `GET /api/system/ai-status` |

## 7. Caderninho de anotações

`Note.cs`: nota em markdown livre, ligada a **uma** Daily ou ao Projeto Semanal, com tags. CRUD:
`POST /dailies/{id}/notes`, `POST /weeklies/{id}/project/notes`, `PUT/DELETE /notes/{id}`,
`GET /courses/{id}/notes` (com filtro), `GET /courses/{id}/notes/tags`. Tela: `NotebookPage.tsx`.

## 8. Salas práticas (Fase 110 a 118)

`/salas`. O ambiente (Kali + alvo) roda no Docker do próprio aluno, por script no zip da sala. A
plataforma confere a flag por hash e avalia áudio por tarefa. Rotas: `GET /courses/{id}/rooms`,
`GET /rooms/{id}`, `PUT .../machine`, `POST .../tasks/{tid}/flag`, `/hint`, `/voice`, `/voice-text`,
`POST /rooms/{id}/final/voice` e `/voice-text`, `GET /rooms/{id}/environment`. Entidades:
`Room`, `RoomTask`, `RoomProgress`, `RoomTaskResult`, `RoomFlag`.

## 9. Painel de gestão (`/api/admin/*`, só admin)

Visão geral; alunos (editar nome/e-mail, enviar e-mail de redefinição, desativar/reativar, mudar
papel, resetar curso); turmas; cursos (criar, editar catálogo, publicar, arquivar, visibilidade);
convites (criar, listar, revogar); curadoria (prévia e importação de dias, listar e apagar dias
antigos); retenção (D1/D7/D30 por coorte); uso de IA (custo estimado, preços e limites).
Rotas em `Program.cs` linhas 1494 a 1665.

## 10. Operação por linha de comando (`dotnet run --project backend/src/Focadu.Api -- <comando>`)

`importar <curso> [--dia N] [--dry-run] [--confirmar] [--projeto]`, `importar-salas <curso>`,
`resetar-usuarios`, `convite` (`--listar`), `admin promover <email>`, `feedback <curso>`, `seed`.

## 11. Produção de conteúdo (fora do app, mas parte do sistema)

Skills em `.claude/skills/` (curadoria, curar-conteudo, curar-semana, curar-sala, ficha-do-dia,
fichas-semana, ficha-do-curso, glossario-do-curso, aplicar-elementos-visuais, importar-producao,
registrar-rascunho, rodar-projeto) e agentes em `.claude/agents/` (curador, editor-pedagógico,
revisor-editorial, figma-designer, figma-diretor, capturador-telas). O conteúdo vive em
`secret/conteudo/<curso>/semana-N/dia-N.json` e é importado com linter, hash e dry-run.

## 12. O que **não** encontrei no código

- Notificação ou lembrete de estudo (e-mail, push, WhatsApp). Só e-mails transacionais (código e redefinição).
- Integração com calendário externo (iCal, Google Calendar).
- Webhooks de saída ou assinatura de eventos.
- Chave de API ou token de serviço para acesso de máquina à API.
- API de autoria de curso/dia/atividade (conteúdo só entra por arquivo + importador).
- Exportação dos dados do aluno (CSV/JSON) por endpoint do aluno.
- Preferências do aluno no servidor além de interesses, linguagens, privacidade do feed e guias vistos
  (som, limite de gravação, curso escolhido e posição no mapa ficam em `localStorage`, só no navegador).
- Framework de teste de frontend.
