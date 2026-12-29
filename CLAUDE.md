# Focadu — contexto do projeto

> Leia isto primeiro em qualquer sessão nova. Este arquivo é um **mapa de orientação e regras de
> processo** — não duplica o estado técnico detalhado, que vive em `docs/arch/estado/`. Se algo
> aqui divergir de `docs/arch/estado/`, o `docs/arch/estado/` vence (é o documento vivo).

## O que é

Focadu é uma plataforma pessoal de estudo gamificada e multi-curso. O curso piloto é "Web
Security" (currículo completo desde a Fase 26: 4 módulos / 12 semanas / 12 projetos; desde a Fase 69,
72 dias - 6 por semana, o 6º é a ponte pro projeto, "code comigo" desde a Fase 79). A
missão do produto é forçar compreensão real de fundamentos — não resposta fácil de IA — através de
sessões diárias com múltiplas etapas, avaliação por voz via Groq (transcrição Whisper + nota/
feedback por LLM), sistema de pontuação/reforço adaptativo, atividades variadas (quiz, ligar-
palavras, cloze, roleplay, leitura, vídeo) e prova pública de evolução (commit no GitHub +
publicação no LinkedIn ao fim de cada módulo). É construído do zero, em fases sequenciais, cada
uma via um prompt técnico colado no Claude Code — ver "Mapa da documentação" abaixo para como o
histórico disso é preservado.

Desde a Fase 12 o app é multiusuário com autenticação real (JWT). Desde a Fase 13a o domínio é
**Template vs. Instância**: `Course`/`Monthly`/`WeeklyTemplate`/`DailyTemplate`/`DailyActivity` são
currículo compartilhado (admin-authored); `Weekly`/`Daily`/`ActivityResponse`/`WeeklyProject`/
`ModulePublication` são progresso por usuário, criados na matrícula (`Enrollment`, via
`EnrollUserInCourseUseCase`).

## Estrutura do monorepo

```
focadu/
├── CLAUDE.md          <- este arquivo
├── docs/              <- documentação de todo o projeto (não só backend), ver mapa abaixo
├── backend/           <- .NET, Hexagonal (Ports & Adapters) + DDD (Dockerfile próprio)
├── frontend/          <- Vite + React + TypeScript (Dockerfile + nginx.conf próprios)
├── docker-compose.yml / .env.example   <- stack de produção, ver docs/DOCKER.md
├── .github/workflows/ <- ci.yml (build+test+lint) e deploy.yml (runner self-hosted Linux, pós-CI)
├── .claude/           <- skills (`skills/`), agentes `curador`, `editor-pedagogico`, `revisor-editorial` e `figma-designer`, e `launch.json`
├── whatsapp-service/  <- serviço Node isolado de notificação, fase futura (ainda placeholder)
└── secret/            <- git próprio, ignorado pelo repo principal (ver .gitignore).
                          Documento de produto/negócio (MESTRE.md) + curadoria de conteúdo
                          didático + rascunhos de ideias não decididas. NÃO é a referência
                          técnica — isso é sempre docs/arch/estado/.
```

## Stack

- **Backend**: .NET 10, C# puro no domínio, PostgreSQL + EF Core (Code-First), xUnit, ASP.NET Core
  minimal APIs. Camadas com regra de dependência única: `Api -> Infrastructure -> Application ->
Domain` (`Domain` nunca depende de nada externo). `Focadu.Tests` cobre só domínio puro e funções
  `internal static` da Application — não há fakes de repositório no projeto.
- **Frontend**: Vite + React 19 + TypeScript + React Router 7 + Tailwind CSS v4 (tokens via
  `@theme`), client HTTP tipado com fetch nativo, sem lib de estado extra.
- **Serviços externos**: Groq (Whisper `whisper-large-v3` p/ transcrição, `openai/gpt-oss-120b` p/
  avaliação e analogias personalizadas, sempre JSON mode) e GitHub API (commit de módulo, base do
  futuro SAST). Validação de post no LinkedIn é só estrutural (formato da URL).

## Comandos de verificação

- Backend: `dotnet build backend/Focadu.slnx` e `dotnet test backend/tests/Focadu.Tests/Focadu.Tests.csproj`
  (avisos de conflito de versão do EF Core em `Focadu.Tests.csproj` são pré-existentes). O CI hospedado
  exclui `CuratedContentAllFilesTests`, `CertificationCoverageFileTests` e `CuratedCourseImporterTests`
  (precisam do repo `focadu-secret`) — **rodá-los localmente depois de editar qualquer curadoria**.
- Frontend (em `frontend/`): `npx tsc -b`, `npm run lint` (oxlint) e `npm run build`. Não existe
  framework de teste de frontend.
- Seed: `dotnet run --project backend/src/Focadu.Api -- seed` (idempotente por Curso). Migrations
  aplicam sozinhas no boot da Api; gerar nova com `dotnet ef migrations add` (não precisa de Postgres,
  via `FocaduDbContextFactory`).
- Chaves externas (`Groq:ApiKey`, `GitHub:Token`, `Smtp:*`, `Frontend:BaseUrl`) via user-secrets/env;
  ausentes **não impedem o boot** — só falham, com erro claro, quando o recurso é usado.

## Convenções e armadilhas já descobertas (leia antes de mexer em código)

Cada uma custou um bug real ou uma conversa; o porquê está em `docs/fases/fase-N/` e `docs/ESTADO-HISTORICO.md`.

- **Score é sempre calculado no servidor**, nunca recebido do cliente (Fases 3/4). Gabarito
  (`IsCorrect`, `ExpectedAnswer`, `TerminalQuality`) vai `null` no DTO até a 1ª resposta.
- **Template vs. Instância** (Fase 13a): `Weekly`/`Daily` de instância expõem `Number`/`Title`/
  `Activities` como _pass-through_ do template — nunca duplicar. Dado derivável (`DailyStatus`,
  ranking, badges, Score) é **calculado sob demanda**, não persistido.
- **"Qual Daily vem a seguir" é por progresso, não por calendário** (`DailySequencing`, Fase 38b).
  `Daily.Date` serve só pra exibição e pra distinguir Replay/ReadOnly, nunca pra liberar conteúdo.
- **Tempo**: `IClock.Today()` usa `DateTime.Now` de propósito (dia vivido pelo usuário); timestamps
  de auditoria são UTC. O container precisa de `TZ=America/Sao_Paulo` no compose (Fase 43).
- **EF Core**: `Guid` gerado no domínio com `ValueGenerated.Never` centralizado em
  `FocaduDbContext.OnModelCreating` (sem isso o tracker emite `UPDATE` em vez de `INSERT`); enums
  como string. Bug de EF/Postgres só aparece rodando contra banco real, nunca em teste de domínio.
- **Testes**: só domínio puro e funções `internal static` da Application (`InternalsVisibleTo`).
  Sem fakes de repositório e sem teste dos adapters Groq — avaliação por IA é verificada ao vivo.
- **Adapters Groq**: JSON mode quando a saída é estruturada; **"em português" explícito em todo
  prompt** (Fase 38b); resposta malformada vira `ExternalServiceException`, nunca nota inventada.
  Resumo Falado = 2 chamadas (correção da transcrição, depois nota — Fase 42); a nota mede completude
  contra a **instrução** da atividade, não contra o conteúdo curado inteiro. Personalização por
  interesses só entra no feedback, nunca no Score.
- **Erros da Api**: sempre o envelope `{ error, message }`; `DomainException.Code` decide o status
  (`ApiExceptionHandler`).
- **Frontend**: estado que sobrevive à navegação vive em store módulo-level com `useSyncExternalStore`
  (`lib/`); hook e componente nunca no mesmo arquivo (quebra fast refresh). **As sessões automatizadas
  não têm navegador: o Claude não confere layout, áudio ou microfone ao vivo — avisar o Falves do que
  ficou sem verificação visual** em vez de afirmar que funciona.
- **Seed/curadoria**: seed é idempotente por Curso e não recarrega edição de dia já seedado. Pra ver
  edição em banco local: `UPDATE` direto em `CuratedContents.BodyText` (preserva progresso) ou recriar
  o curso.
- **Processo**: onde o prompt é ambíguo em schema/domínio, perguntar ao Falves antes (padrão desde a
  Fase 1). **Nunca** adicionar linha `Co-Authored-By`/atribuição ao Claude em commits ou PRs deste
  repositório (preferência do Falves, ver memória do projeto).

## Estado atual

Última fase: **Fase 128 — Login de 30 dias** (29/12/2026, branch `login-30-dias`: token e cookie de 30 dias, renovados em `GET /auth/me`; ver `docs/fases/fase-128/`). Antes: **Fase 127 — Reimportar mantendo as respostas** (28/12/2026, branch `videos-wstg-1-a-42`: `importar --manter-respostas` e `manter_respostas` no `publicar-conteudo`, vídeos das sessões 1 a 42 do wstg; ver `docs/fases/fase-127/`). Antes: **Fase 126 — Vídeos próprios nas sessões** (28/12/2026, no ar: mp4 no Cloudflare R2, `externalUrl` `/videos/<nome>.mp4`, projeto Remotion em `tools/videos/`; bucket e `videos.falveshub.com` ativos; ver `docs/fases/fase-126/`). Antes: **Fase 125 — Fontes do digest do dono** (11/12/2026, branch `fase-125-digest-dono`: `GET /api/admin/feedback-report` e `from`/`to` em `/api/admin/ai-usage`, só admin, sem migration; ver `docs/fases/fase-125/` e `docs/muse-context/fase-3b-digest-dono.md`). Antes: **Fase 124 — Progresso do curso para o digest da integração** (11/12/2026, branch `fase-124-progress`: `GET /api/integration/courses/{id}/progress?from=&to=` com dailies da semana, nota do dia, alvos de dia aberto e status do projeto semanal; `targetText` em `review-sources`; sem migration; ver `docs/fases/fase-124/` e `docs/muse-context/fase-3a-progress.md`). Antes: **Fase 123 — Fontes de revisão espaçada para a integração** (11/12/2026, branch `fase-123-review-sources`: `GET /api/integration/courses/{id}/review-sources` com notas, respostas abaixo de 80, `newTerms` só de dia concluído e datas das revisões do caderninho; `DailyTemplate.NewTermsJson` preenchido pelo importador; ver `docs/fases/fase-123/` e `docs/muse-context/fase-2a-review-sources.md`). Antes: **Fase 122 — Fase 1 da integração** (`today` e `study-calendar` da integração com título, alvos, semana e sessão; PR 58) e **Fase 121 — Token de integração** (`docs/fases/fase-121/`). Antes: **Fase 119 — Tutor de leitura por voz** (07/12/2026, branch `fase-119-tutor-3d`: botão "Chamar tutor" na etapa de leitura, painel que lê o texto com a voz do navegador e responde dúvidas por microfone (Whisper) ou texto; perfil por curso no bloco `"tutor"` do `curso.json`; sem histórico no banco, sem 3D; **não testado ao vivo**; ver `docs/fases/fase-119/`). Antes: **Fase 118 — Dia prático em 3 etapas** (07/12/2026, mergeada no PR 52: sessão só de sala com `salaEtapa`, `etapas` no `sala.json`, tela da etapa; falta conteúdo e ver no navegador; ver `docs/fases/fase-118/`). Antes: **Fase 117 — salas por capítulo** (sem voz, escada de dicas, abas Anexos e Cheat sheet). Antes: **Fase 115 — Molde D2** (19/11/2026, branch `fase-115-molde-d2`: no curso em sessões o reforço abre no dia seguinte e vem antes da sessão nova, Quiz de aposta que não conta erro, voz de recuperação sem leitura; wstg refeito em sessões de 1 ideia, 20 na época; hoje o curso só cobre os capítulos repassados pela empresa e estão no ar as sessões 1 a 18, sem salas desde 23/11/2026, ver `secret/processo/cursos/wstg/estado.md`; ver `docs/fases/fase-115/`). Antes: **Fase 114 — avaliação por voz por ideias** (19/11/2026). Antes: **Fase 113 — Ponte intercalada com editor fixo** (18/11/2026, branch `fase-113-ponte-intercalada`: molde Foco dividido na ponte, tipo `Parsons` (ordenar linhas), Prever sem erro do dia, `codeMarks`/`codeCheck`/`refaz` no CodeStep, `/vazia` no lab da S1; ver `docs/fases/fase-113/`). Antes: **Fase 112 — Sessões na Trilha, no Início e na Visão da semana** (17/11/2026, branch `fase-112-sessoes-na-trilha`: "Sessão N" no lugar de "Dia N" no curso em sessões, Marca de sala no caminho, sala pendente como Destaque do Início; ver `docs/fases/fase-112/`). Antes: **Fase 111 — Curso em sessões** (17/11/2026, branch `fase-111-sessoes-por-dia`, ainda não em produção: `Course.StudyFormat` Daily | Sessions e `SessionsPerDay` do curso.json, `SessionRules` com cota de sessões por dia e a sala da sessão (`salaDaSessao`) travando a seguinte; curso Daily não muda; ver `docs/fases/fase-111/`). Antes: **Fase 110 — Salas práticas estilo TryHackMe** (16/11/2026, na branch `fase-110-salas`: Kali + alvo no Docker do aluno, flag por hash, áudio por entrega, comando `importar-salas`; ver `docs/fases/fase-110/`; Fase 107, imagem de conclusão da semana pro post do LinkedIn, 27/10/2026; Fase 106, publicação só no LinkedIn com post da Focada e trilha que aponta pro castelo, 27/10/2026; Fase 105, repositório do projeto sai quando o projeto abre, 26/10/2026; Fase 104, `importar` lê o projeto.json, 22/10/2026; Fase 103, Medição de produto (aba Retenção), 15/10/2026; Termos e aceite: Fase 102; README do Projeto Semanal: Fase 100b; Travas de IA: Fase 101; Backup e Forgejo privado: Fase 100; Segurança de borda: Fase 99; Higiene da base: Fase 98; 1ª do plano da v0.1.0 em `secret/produto/rascunhos/plano-v0-1-0-cenario-a.md`; painel, lacunas de operação: Fase 97; Turmas: Fase 96; SQLite no laboratório: Fase 95; painel de gestão: Fase 94).

Histórico completo dos marcos (Fases 25–87, com o porquê de cada decisão): `docs/ESTADO-HISTORICO.md` —
só abrir quando precisar. Estado técnico vivo: `docs/arch/estado/`; detalhe por fase: `docs/fases/fase-N/`.

Resumo do que existe hoje:

- **Cursos**: Web Security (4 módulos / 12 semanas / 72 dias — 6 por semana, o 6º é a ponte "code comigo" —
  e 12 projetos semanais), Linux e Python pra Web Security (pré-requisitos, semana sem Projeto Semanal,
  seed genérico por `secret/curadoria/<slug>/curso.json`). Cursos livres, sem trava, com recomendação
  (Fase 84). Linux publicado em 30/09/2026.
- **Front**: tudo em pixel art (mapa, start, daily, perfil, squad, loja, ranking, visão da semana), telas sem
  rolagem externa, guia das telas com tour (`lib/guiaTelas.ts`).
- **IA (Groq/GitHub)**: avaliação de Resumo Falado, analogia "Pra você", chat rápido, revisão do Caderninho,
  avaliação de ponte/Projeto Semanal, dica da Focada no laboratório de código; prompts citam o curso (Fase 85).
- **Refação dos cursos (Fase 92)**: plano em `secret/produto/PLANO-CURADORIA.md`. A Api lê `secret/conteudo/`; dia novo entra
  pelo comando `importar <curso>` (linter, molde v1, hash, `--confirmar`), nunca SQL. Analogia "Pra você" desligada por flag;
  conversa por voz com devolutiva; aquecimento e feedback do dia; trilha gerada dos dados do curso (mapa por regiões apagado).
  Pilotos no ar desde 05/10/2026 (Linux, Web Security e Arquitetura, Dia 1), usuários resetados. Os dias antigos foram
  apagados em produção em 12/10/2026 pelo Painel de gestão: cada curso tem no banco só os dias curados (hoje D1–D6). Ver `docs/fases/fase-92/`.
- **Laboratório de código e missão no terminal (Fases 86–90, 95)**: o aluno roda código (Pyodide, JavaScript, Bash no v86, SQL no SQLite do Pyodide desde a Fase 95)
  e missões de terminal no navegador, sem tocar a API. Mais de um curso (89), notebook com trilhos e gavetas (91).
  Detalhe em `docs/HISTORICO-FASES.md` e `docs/fases/fase-86/` a `docs/fases/fase-91/`.
- **Cadastro (Fase 93)**: teste fechado com convite de tester (comando `convite` da Api) e confirmação de e-mail por código
  de 6 dígitos, atrás das chaves `Signup:*` (desligadas por padrão, ligadas no `.env` de produção). Ver `docs/fases/fase-93/`.
- **Painel de gestão (Fase 94)**: `/gestao`, só para admin (`User.Role`, papel dado pelo comando `admin promover <email>` da Api ou, desde a Fase 97, pela aba Alunos). Abas Visão geral, Alunos (resetar curso), Convites (1–20 usos, 1–30 dias), Curadoria (importar tudo ou nada, apagar
  dias antigos) e Uso de IA (medição de cada chamada ao Groq, custo estimado com tabela de preços; nada bloqueia). Ver `docs/fases/fase-94/`.
- **Curso em sessões (Fase 111)**: `formato: "sessoes"` no curso.json (wstg, 3 por dia). Cada sessão é uma Daily; a regra de 1 por dia vira `SessionRules` (cota + sala da sessão anterior feita) só nesse formato, e a sala da sessão abre quando a sessão é concluída. Ver `docs/fases/fase-111/`. Desde a Fase 112 a Trilha, o Início e a Visão da semana mostram as sessões ("Sessão N", Marca de sala, `DailyStatusSummaryDto.SessionRoom`); ver `docs/fases/fase-112/`.
- **Molde D2 (Fase 115)**: wstg com 1 ideia e 2 blocos por sessão, vozes de recuperação (`retomaSessao`), aposta (`"aposta": true`, `DailyActivity.IsBet`); no curso em sessões o reforço abre no dia seguinte (`SessionRules.IsReinforcementOpen`). Molde em `secret/processo/molde/molde-d2.md`. Ver `docs/fases/fase-115/`.
- **wstg em produção (30/11/2026)**: sessões 1 a 18 no ar (cap. 2: 2.1, 2.2, 2.7 e 2.8, só sessões, sem salas, desativadas em 23/11; a sessão 18 é a 1ª do cap. 4). O `sessoesPorDia` voltou de 6 (ritmo provisório) para 3 em 30/11/2026 (PR 7 do `focadu-secret`, aplicado pelo `publicar-conteudo` só com o dia 5, com backup antes). O dry-run de 30/11 deu `Unchanged` nas sessões 5 a 14, 16, 17 e 18, e `NeedsConfirmation` nas sessões 1 a 4 (o arquivo perdeu `salaDaSessao` em 23/11 e produção ainda tem o vínculo) e na 15 (3 ajustes de texto de 29/11 ainda não aplicados); aplicar exige `confirmar=true`, que apaga respostas de alunos, então só com decisão do dono. O plano do cap. 4 em 115 sessões (sessões 18 a 132, 3 por dia) é só proposta em espera: `secret/processo/cursos/wstg/curso.plano-132.json`. Estado vivo, por sessão, em `secret/processo/cursos/wstg/estado.md`.
- **Ponte intercalada (Fase 113)**: dia com `"formatoPonte": "intercalada"` abre no molde Foco dividido (editor e terminal fixos, aba Passo | Código no celular), com abertura, 3 blocos (explicação, Prever, Fazer/Corrigir/Ordenar, voz) e voz final; o Prever e o Ordenar não contam erro do dia. A ponte "code comigo" e a antiga seguem iguais. Nenhum dia foi curado ainda no formato novo. Ver `docs/fases/fase-113/`.
- **Salas práticas (Fase 110)**: `/salas`, fora da Daily. O ambiente (Kali com desktop + alvo) roda no Docker do aluno pelo `iniciar.sh` do zip da sala, que desliga sozinho; a Focadu confere a flag (hash) e avalia um áudio por tarefa e um de fechamento. Conteúdo em `secret/conteudo/<curso>/salas/<slug>/`, importado por `importar-salas <curso>` (separado do `importar`). Ver `docs/fases/fase-110/`.
- **Importar projeto (Fase 104)**: `importar <curso>` sem `--dia` também importa o `projeto.json` da semana (substitui o projeto por completo, `--confirmar` se algum aluno já entregou). Ver `docs/fases/fase-104/`.
- **Retenção (Fase 103)**: o front registra tela e aparelho (celular/tablet/computador, 1 linha por aluno/dia/tela) e a aba Retenção do painel mostra
  retorno D1/D7/D30 por coorte, Daily → Projeto Semanal, onde param e aparelho por tela, calculados ao abrir. Ver `docs/fases/fase-103/`.
- **Turmas (Fase 96)**: aba Turmas do painel. Convite de turma matricula o aluno nos cursos dela e ele só vê esses cursos; curso pode
  ser "só pra turmas" (aba Curadoria). Regra única de quem vê cada curso: `CourseViewer`. Ver `docs/fases/fase-96/`.
- **Operação do painel (Fase 97)**: o admin edita nome e e-mail do aluno, manda o e-mail de redefinição de senha (nunca vê a senha), desativa e reativa contas (soft delete que vale na hora e tira o aluno do ranking e do squad) e promove ou rebaixa admin; aba Cursos para criar curso vazio, editar o catálogo, publicar e arquivar (seed e importador respeitam o que o painel decidiu). Ver `docs/fases/fase-97/`.
- **Infra**: deploy automático por push (CI/CD) na Oracle Cloud, em runner self-hosted Linux ARM64
  (`[self-hosted, Linux, focadu-oracle]`), sem homologação, Forgejo interno pros repositórios de Projeto
  Semanal. Detalhes na seção "Host de produção e deploy" abaixo; `docs/DOCKER.md` ainda tem trechos de
  quando o host era um Mac.

Regras que valem a partir daqui:

- **Toda tela é desenhada no Figma e aprovada antes do código** (decisão do dono, Fase 74).
- **Mudou uma tela, atualize o guia dela** em `frontend/src/lib/guiaTelas.ts`.
- Conteúdo curado novo com diagrama/bloco de código: via skill `aplicar-elementos-visuais`, um dia por vez
  (seis dias do Web Security ficaram de propósito sem diagrama — ver `secret/curadoria/CURADORIA.md` seção 4).

Pendências conhecidas: auditoria estática de segurança (SAST) dos repositórios de projeto semanal (escopo
definido na Fase 24c, não implementada).

## Host de produção e deploy

**Produção roda na VM da Oracle Cloud** (runner `oracle-focadu`, máquina `focadu-vm-vnic`, Linux ARM64),
confirmado no log do Deploy de 02/10/2026 (`deploy.yml`: `[self-hosted, Linux, focadu-oracle]`). **Não é
mais o Mac** — o `/Users/falves/Dev/Servidor/CONTEXTO.md` (21/09, deploy no Mac via `falveshub-server`)
e partes de `docs/DOCKER.md` estão desatualizados nisso; o `deploy.yml` é a verdade.

- Público: `focadu.falveshub.com` (Cloudflare Tunnel, domínio `falveshub.com`). Compose de produção:
  front `:5280`, api `:5282`, db `:5432`; containers `focadu-frontend/-backend/-postgres/-forgejo`.
  `rafalves106/focadu-secret` (privado, conteúdo editorial) fica clonado em `secret/` na VM.
- Push em `main` → CI (`ci.yml`, em `ubuntu-latest`) → `deploy.yml` (via `workflow_run`, na VM) →
  `git reset --hard origin/main` no código e no `secret/` → `docker compose up -d --build` → seed
  idempotente → healthcheck. **O `reset --hard` roda no próprio diretório de trabalho da VM: edição
  não commitada em arquivo versionado lá se perde no deploy.** Um commit só de docs também dispara
  o deploy inteiro.
- O `.env` de produção (JWT, Groq, SMTP, Forgejo; nunca versionado) mora na VM. `GITHUB_TOKEN` fica
  **deliberadamente em branco** (a prova pública de projeto usa o Forgejo interno) — não preencher sem
  perguntar.
- Homologação (`focadu-hml`, branch `develop`) foi **descontinuada** (17/09, Fases 49/50/53) — não
  recriar. A rota `hml-focadu.falveshub.com` ainda dava 502 em 21/09 (remover no Cloudflare Zero Trust).
- O checkout em `/Users/falves/Dev/Servidor/focadu` (Mac) não é mais usado pelo deploy.
