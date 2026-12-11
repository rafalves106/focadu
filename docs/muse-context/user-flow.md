# Focadu — fluxo diário do aluno, passo a passo

> Reconstruído a partir de `frontend/src/main.tsx` (rotas), `frontend/src/lib/sessionSteps.ts`,
> `GetTodayUseCase`, `CompleteDailyUseCase`, `DailySequencing`, `SessionRules` e `EvaluationPolicy`.
> Não observei o app rodando. Várias telas (ranking, caderninho, projeto semanal, certificações, detalhe da semana)
> não têm rota própria: são escolhidas por parâmetros de `/start` (ver `frontend/src/routes/StartPage.tsx`).

## 0. Primeira vez (uma só vez)

1. **Cadastro** em `/login` (registro). Com `Signup:InviteOnly` ligada, precisa de convite de tester;
   com `Signup:EmailVerification` ligada, confirma o e-mail com código de 6 dígitos em `/confirmar-email`.
   (As chaves ficam desligadas por padrão e ligadas no `.env` de produção.)
2. **Aceite dos termos** em `/aceite`.
3. **Onboarding** em `/onboarding` e **entrevista de perfil** em `/onboarding/perfil`: interesses,
   linguagens preferidas (Python/JavaScript) e notas livres.
4. **Escolha de curso** em `/selecionar-curso`. A matrícula (`POST /api/enrollments`) cria as Weeklies
   e Dailies do aluno. Cursos são livres, com recomendação do que fazer antes.
5. **Tour do app** (guia das telas), com o estado "já vi" salvo no servidor.

## 1. Rotina de cada dia

```
/start  ->  /hoje  ->  etapas da sessão  ->  concluir  ->  resultado  ->  (reforço / sala / próxima)
```

1. **`/start`** (dashboard): mostra o curso, o destaque do dia, Gems, ofensiva e atalhos (trilha,
   visão da semana, squad, ranking). Com mais de um curso, há seletor de curso.
2. **`/hoje`** chama `GET /api/today`. O servidor decide a Daily atual **por progresso, não por
   calendário**: primeiro a Daily em andamento mais recente; senão a não concluída de menor
   número da matrícula. No curso em sessões, um reforço já aberto vem antes da sessão nova.
3. **Iniciar ou retomar** (`POST /dailies/{id}/start`). Opcionalmente há um **aquecimento**
   (`GET /dailies/{id}/warmup`).
4. **Etapas da sessão** (`SessionShell`), em ordem do `orderIndex`. Um dia típico agrupa umas 18
   atividades em uns 8 blocos: Leitura, Resumo por voz, Vídeo, Quiz, Lacunas, Ligar, Roleplay, Voz.
   Dias de código trazem Passo, Missão no terminal e Ordenar.
   - Quiz, ligar, lacuna e roleplay: o servidor corrige e devolve nota e gabarito só depois da resposta.
   - Voz: o aluno grava (limite de 5, 10 ou 15 min, local) ou digita; Whisper transcreve e o modelo
     dá nota e feedback. A nota mede completude contra a instrução da atividade.
   - Código: o aluno roda no laboratório do navegador e manda código e saída; a IA confere contra
     a rubrica. São poucas tentativas; depois disso aparece a solução de referência. Passo de código
     e Ordenar não contam como erro do dia.
   - Leitura e vídeo: concluir só marca a etapa (nota 100 fixa, fora da média).
   - Ao lado: assistente de estudo (chat), tutor de leitura por voz (quando o curso tem), caderninho
     de anotações, pomodoro e materiais.
5. **Reforço**: cada resposta reprovada (nota < 80) soma penalidade. Ao chegar a 3 pontos, o servidor
   cria uma **Daily de reforço**. Duas Dailies fracas na mesma semana criam um **reforço semanal**.
   No curso em sessões, o reforço abre no dia seguinte.
6. **Concluir** (`POST /dailies/{id}/complete`). Retorna Gems ganhas (+1; bônus +2 numa Daily de
   reforço aprovada em tudo; respeita teto mensal), ofensiva atual e se um reforço foi disparado.
   O aluno vê a tela de resumo e pode dar **feedback do dia** (clareza e onde travou).
7. **Limite diário**: no formato `Daily`, 1 Daily por dia por curso; refazer é replay (sem Gems).
   No formato `Sessions`, vale a cota `SessionsPerDay` (hoje 3 no wstg, por `curso.json`) e a **sala
   da sessão** (quando existe) precisa ser feita para a seguinte abrir.
8. **Sala prática** (quando a sessão aponta uma): `/salas/{id}`. O aluno sobe o ambiente Docker na própria
   máquina, marca a máquina, envia flags (conferidas por hash), pede dicas e grava áudio por tarefa.

## 2. Rotina de cada semana

- A semana tem 6 dias; no `web-security` o 6º é a **ponte "code comigo"** (código guiado). Cada
  semana termina em **Projeto Semanal** (`WeeklyProjectPage`, aberta por parâmetro de `/start`): o aluno escolhe a linguagem,
  recebe README e um repositório no **Forgejo interno** (com token pessoal), entrega e pede avaliação
  por IA. A semana "linux" e a de "python" não têm projeto.
- Durante o Projeto Semanal a ofensiva fica em **pausa** (`StreakPauseWindows`).
- Nota da semana = 70% média das Dailies + 30% nota do projeto. Semana perfeita rende +5 Gems.
- **Fim de módulo**: o aluno gera um rascunho de post (IA), publica no LinkedIn e envia a URL
  (`POST .../publication/submit`). A validação é só do formato da URL. Módulo perfeito rende +30 Gems.

## 3. Progresso, visão e motivação

- **Trilha e visão da semana**: situação de cada dia (`Locked`, `Available`, `InProgress`,
  `Completed`); no curso em sessões aparecem "Sessão N" e a marca da sala.
- **Perfil** (`/perfil`): calendário dos últimos 14 dias (estudou, folga, pausa, faltou), badges,
  Gems, ofensiva atual e maior, indicação.
- **Ranking** (tela `RankingPage`, aberta por parâmetro de `/start`, por curso: semanal, mensal, curso inteiro), **Squad** (`/squad`: QG,
  ranking do grupo, "cheers", pedidos de entrada) e **Certificações** sugeridas por módulo.
- **Loja** (`/loja`): gasta Gems em cosméticos do agente (avatar) e equipa.
- **Ofensiva quebrada**: ao voltar depois de faltar, o app avisa uma vez
  (`PUT .../streak/acknowledge-broken`). Existe uma folga móvel (`StreakRestAvailable`).

## 4. Customização que o aluno tem hoje

| O quê | Onde fica | Evidência |
|---|---|---|
| Interesses, linguagens preferidas e notas do perfil | servidor | `PUT /users/me/profile` |
| Esconder notas no feed do squad | servidor | `PUT /users/me/squad-feed-privacy` |
| Cosméticos e avatar | servidor | `/marketplace/*`, `/agent` |
| Escolha do curso e linguagem do projeto | servidor | `POST /enrollments`, `POST .../project/language` |
| Limite de gravação de voz, som da interface, curso escolhido, posição no mapa | **só o navegador** (`localStorage`) | `frontend/src/lib/settings.ts`, `courseChoice.ts`, `worldPosition.ts` |
| Ritmo de estudo (quantas sessões por dia) | **não é escolha do aluno**; é do curso | `Course.SessionsPerDay` |

O aluno **não** escolhe horário de estudo, meta diária própria, ordem dos dias nem pula conteúdo (a ordem
é por progresso). Não encontrei lembretes nem agenda no código.

## 5. Fluxo do admin (resumido)

`/gestao/*`: o admin acompanha visão geral, alunos, turmas, convites, cursos, retenção e uso de IA, e
importa conteúdo curado pelo painel. O conteúdo novo é escrito fora do app (skills de curadoria),
validado pelo linter e importado com `--dry-run` antes de aplicar.
