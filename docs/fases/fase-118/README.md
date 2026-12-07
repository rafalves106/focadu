# Fase 118 - Dia prático: 1 sala em 3 etapas (07/12/2026)

**Estado (07/12/2026):** código mergeado no `main` (PR 52, branch `fase-118-dia-pratico-em-etapas`). Falta o conteúdo (item 4 abaixo) e
**nada foi visto no navegador nem rodado contra um banco**: as migrations `Fase118EtapasDaSala` e `Fase118SessaoSoDeSala` ainda não foram
aplicadas e as telas (`/hoje` numa sessão de etapa, `/salas/:id?etapa=1`) não foram vistas ao vivo.

Origem: o dono decidiu (07/12/2026) que cada grupo de testes do wstg termina num dia prático de 3 sessões que é **1 sala em 3
etapas**, uma etapa por sessão, sem `dia-N.json` de teoria, e que a sala **nunca trava** a sessão seguinte. Plano:
`secret/processo/cursos/wstg/roteiro.md` (123 sessões) e `salas/plano-salas-por-capitulo.md`.
Telas no Figma `Redesign - Focadu`, página "Salas práticas (proposta)", y=7800: etapa 1 de 3 (`137:2398`) e etapa concluída (`137:2442`),
aprovadas em 07/12/2026.

## Feito
- **`etapas` no sala.json** (`RoomImporter.Stages`): lista de 2 a 4 `{ titulo, tarefas: [chave] }`; juntas cobrem todas as tarefas,
  cada uma uma vez e na ordem. Guardado em `Rooms.StagesJson` (migration `Fase118EtapasDaSala`) e devolvido em `RoomStateDto.Stages`
  (`RoomStageDto`: número, título, números das tarefas, feitas, concluída). Testes: `RoomStagesTests`.

- **Sessão só de sala (passo 1, 07/12/2026).** `dia-N.json` mínimo: `{ "dayNumber": N, "moldeVersion": "sala-etapa", "curatedContents": [], "activities": [], "salaEtapa": { "sala": "<slug>", "etapa": 1 } }`.
  `CuratedDayImporter.PeekRoomStage` recusa atividades, conteúdos ou `salaDaSessao` junto. `ImportCuratedDaysUseCase` confere que a sala existe em
  `conteudo/<curso>/salas/`, que o `sala.json` é válido e tem a etapa; esse dia não passa pelo molde v1 nem pelo linter de dia.
  `DailyTemplate.RoomStageSlug`/`RoomStageNumber` (migration `Fase118SessaoSoDeSala`), `Room.TasksOfStage`, `DailyStateDto.RoomStage`
  (`DailyRoomStageDto`) e a regra de conclusão: `CompleteDailyUseCase` recusa (409 `sala_etapa_pendente`) a 1ª conclusão enquanto faltam tarefas da etapa
  (`StudyContextResolver.IsRoomStageDoneAsync`; sala não importada ou etapa inexistente não prende o aluno). Testes: `RoomStageSessionTests`.
  Daily sem atividades já era segura nas contas de nota (`CalculateScore` nulo), de semana perfeita e de reforço.

- **Acesso e Hoje (passo 2, 07/12/2026).** `DailyStateDto.RoomStage` (`DailyRoomStageDto`) agora traz também `RoomId`, `RoomTitle`, `TaskCount`, `TasksDone`
  e `Done` da etapa, preenchido em `/hoje`, no estado do dia, ao iniciar/retomar e ao concluir (`StudyContextResolver.RoomStageAsync`; parte pura
  `StageInfo`). Sala ainda não importada devolve só slug e número. A etapa seguinte abre logo depois da anterior pela regra de sessões que já existia
  (cota de 3 por dia): nada novo no domínio, e há teste disso. Telas do Figma corrigidas: o texto "libera amanhã" virou "já liberada".
  Testes: `RoomStageSessionTests`.

- **Front (passo 3, 07/12/2026).** `DailyStateDto.roomStage`, `RoomState.stages` e `roomStage` na trilha (`DailyStatusSummaryDto.RoomStage`, backend e tipos). Tela
  `RoomStageSessionScreen` (`components/session/RoomStageSession.tsx`, ligada no `TodayPage` quando `daily.roomStage`): cartão da etapa, as etapas da sala
  e o botão "Começar/Continuar a etapa N" (leva a `/salas/:id?etapa=N&sessao=<daily>`) ou "Fechar a sessão" quando a etapa está feita (ou a sala não está
  no ar). `GuidedRoomView` recebe a etapa (`RoomPage` lê `?etapa=&sessao=`): faixa `StageBar` e, com as tarefas da etapa feitas, a visão `StageDone`
  (achados, etapas, "Voltar para a sessão" e "Seguir na sala"). A trilha marca "dia prático, etapa N da sala" no nó. Guia das telas atualizado.
  `tsc`, `oxlint` (só avisos antigos) e `vite build` passam. **Não visto no navegador.**

- **Skill e orquestrador (passo 4, parte 1, 07/12/2026; repo `secret/` e `.claude/`).** Skill `curar-sala`: seção "Sala de capítulo" (vale acima do resto: sem voz,
  6 a 9 tarefas, teoria até 60 palavras, cheat sheet, anexos, etapas, `solucoes.json`, instrução ao revisor sem áudio, persona sem áudio, sessões de etapa); molde
  `sala.md` (seção Etapas e dia prático) e `checklist-autoverificacao-sala.md` (seção sem voz). Linter da sala (`sala-cli.js`): modo guiado automático
  (`regras/sala-guiada.js`, testes em `test/sala-guiada.test.js`) com `--solucoes` e `--etapas N`; as regras de áudio não rodam em sala sem voz.
  `processo/scripts/gerar-sessoes-etapa.mjs` (sem LLM) cria os `dia-N.json` de etapa; `curar-modos/salas.sh` dá o prompt de sala de capítulo e chama o gerador
  quando a sala está `revisada` (ficha com "Sessões do dia prático: A a B"); `curar-modos/sessoes.sh` publica a sessão de etapa (`sessoes_etapa`) só com a sala
  revisada e o `dia-N.json` gerado. `salas/estado.md` do wstg com as 10 salas de capítulo do plano de 123 (a fazer). O agente `revisor-editorial` não foi editado
  (tem mudança local alheia): o pedido sem voz vai no prompt, pela skill.

## Falta (nesta ordem)
4. **Conteúdo.** Ficha da sala das sessões 37 a 39 (`identidade-e-autenticacao`; decidir se absorve a `enumerar-usuarios`), aprovação do dono, construir a sala,
   importar sala e dias em produção (backup), e ver as telas no navegador (`/hoje` numa sessão de etapa, `/salas/:id?etapa=1`) com uma sala de teste.
   Ainda não testado de ponta a ponta: `curar.sh salas` e `curar.sh sessoes` com uma sala de capítulo real; as migrations Fase118 não foram aplicadas.

## Verificação
Backend: suíte completa passa (998 testes). Linter da sala: `npm test` (47) passa. `bash -n` nos dois modos do orquestrador. Front: tsc, lint e build.
