# Focadu — visão geral (contexto para o agente Muse)

> Gerado em 10/12/2026 a partir do código da branch `fase-120-titulo-persiste`. Onde algo não foi
> encontrado no código, o texto diz "não encontrado". Nenhum segredo, chave ou valor de `.env` está aqui.
> Fontes de verdade técnicas do próprio repo: `docs/arch/estado/` e `CLAUDE.md`.

## O que a plataforma faz

Focadu é uma plataforma pessoal de estudo, gamificada e multi-curso. A proposta é forçar compreensão
real de fundamentos (e não resposta fácil de IA) por meio de **sessões diárias** com várias etapas:
leitura, vídeo, quiz, ligar palavras, lacunas (cloze), roleplay, conversa por voz avaliada por IA,
passos de código, missões no terminal, ordenar linhas e salas práticas.

Em cima disso há: pontuação calculada no servidor, reforço adaptativo quando o aluno erra, Gems e
ofensiva (streak), ranking, squads (grupos), loja de cosméticos, caderninho de anotações, tutor e
assistente de estudo por IA, e Projeto Semanal com entrega em repositório e publicação no LinkedIn.

Cursos existentes em `secret/conteudo/`: `web-security` (4 módulos, 12 semanas), `wstg`, `linux`,
`termos-estagio`. O `CLAUDE.md` cita também Python, Design Patterns e Arquitetura de Software; esses
três **não têm pasta em `secret/conteudo/` nesta máquina** (podem existir só no banco de produção).

Há dois "públicos" no sistema:

- **Aluno** (`UserRole.Student`): usa o app em `/start`, `/hoje`, `/salas`, `/perfil`, etc.
- **Admin** (`UserRole.Admin`): usa o Painel de gestão em `/gestao/*` (alunos, turmas, cursos,
  convites, curadoria, uso de IA, retenção).

## Stack

| Camada | Tecnologia | Onde |
|---|---|---|
| Backend | .NET 10, C#, ASP.NET Core minimal APIs, EF Core Code-First, PostgreSQL, xUnit | `backend/` |
| Frontend | Vite, React 19, TypeScript, React Router 7, Tailwind v4, fetch nativo, sem lib de estado | `frontend/` |
| IA | Groq: Whisper `whisper-large-v3` (transcrição) e `openai/gpt-oss-120b` (avaliação/analogias/tutor), JSON mode | `backend/src/Focadu.Infrastructure/Services/Groq*.cs` |
| Git | GitHub API (commit de módulo) e Forgejo interno (repositórios de Projeto Semanal) | `GitHubService.cs`, `ForgejoService.cs` |
| E-mail | SMTP (redefinição de senha, código de confirmação) | `Smtp*Sender.cs` |
| Lab no navegador | Pyodide, JavaScript, Bash no v86, SQL no SQLite do Pyodide | `frontend/src/lab/`, `frontend/src/components/code/` |
| Infra | Docker Compose, Cloudflare Tunnel, runner self-hosted Linux ARM64 (Oracle Cloud) | `docker-compose.yml`, `.github/workflows/` |

Chaves externas (Groq, GitHub, SMTP, JWT, Forgejo) entram por user-secrets/variáveis de ambiente. Os
valores não são documentados aqui.

## Arquitetura

Hexagonal (Ports & Adapters) + DDD, com regra de dependência única:
`Api -> Infrastructure -> Application -> Domain`.

```
backend/src/
  Focadu.Domain/          entidades, enums, políticas (EvaluationPolicy, NotePolicy), interfaces de repositório
  Focadu.Application/     casos de uso (um por ação), portas (Ports/I*.cs), DTOs, Seed/importador de conteúdo
  Focadu.Infrastructure/  EF Core + Migrations, adapters Groq/GitHub/Forgejo/SMTP, JWT, BCrypt
  Focadu.Api/             Program.cs (todos os endpoints, 1669 linhas), RateLimiting.cs, ErrorHandling/, Contracts/
backend/tests/Focadu.Tests/   só domínio puro e funções internal static da Application
frontend/src/
  routes/                 telas (Today, Start, Squad, Rooms, Profile, Marketplace, Notebook, ...)
  components/             atividades, shell, admin, tutor, assistant, ...
  api/                    client.ts (fetch), types.ts, admin.ts, rooms.ts
  lib/, lab/              stores módulo-level, helpers, laboratório de código
```

Decisões que importam para quem integra (de `CLAUDE.md` e do código):

- **Template vs. Instância**: `Course/Monthly/WeeklyTemplate/DailyTemplate/DailyActivity` são currículo
  compartilhado; `Enrollment/Weekly/Daily/ActivityResponse/WeeklyProject/ModulePublication` são
  progresso por usuário, criados na matrícula (`EnrollUserInCourseUseCase`).
- **Score é sempre calculado no servidor**, nunca recebido do cliente.
- **"Qual Daily vem a seguir" é por progresso, não por calendário** (`DailySequencing`).
- **Dados derivados** (status do dia, ranking, badges, score) são calculados sob demanda, não persistidos.
- **Erros da API** seguem o envelope `{ error, message }`.
- **Conteúdo de curso não é editável por API de autoria.** Entra por arquivos JSON em
  `secret/conteudo/<curso>/` e pelo comando/painel de importação (ver `features.md`).
- **Autenticação**: JWT em cookie `httpOnly`. Não existe token de API nem header `Authorization`
  (ver `data-and-api.md`).

## Deploy

Push em `main` dispara `ci.yml` (build, teste, lint, auditoria de pacotes) e depois `deploy.yml` na VM
Oracle (`git reset --hard`, `docker compose up -d --build`, seed idempotente, healthcheck). Há também
o workflow manual `publicar-conteudo.yml` (importa dias/projeto em produção com dry-run e backup) e
`vm-ssh-key.yml`. Produção: `focadu.falveshub.com`. Não existe homologação.

## Itens previstos e ainda sem implementação

- `whatsapp-service/`: só um `README.md` ("implementação prevista para fase futura"). Sem código.
- SAST dos repositórios de Projeto Semanal: citado como pendência no `CLAUDE.md`; não encontrei implementação.
- Arcade/UGC, XP/Level/Elo/Patente, PvP: marcados como fora de escopo em `docs/arch/estado/18-fora-de-escopo-ate-agora.md`.
