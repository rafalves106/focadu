# Fase 3A — `progress` (contrato implementado)

Branch `fase-124-progress`. Descreve o código real, não a spec.

`GET /api/integration/courses/{courseId}/progress?from=&to=` — escopo `ler:progresso`. Dono pela claim `sub`; sem matrícula: 404 `matricula_nao_encontrada`. Só leitura, sem Groq.

- `from` e `to` são datas locais (`yyyy-MM-dd`, America/Sao_Paulo). Padrão: `to` = hoje, `from` = `to` − 6 dias. `from > to`: 400 `intervalo_invalido`; mais de 62 dias: 400 `intervalo_muito_longo`; data malformada: 400 `requisicao_invalida`.
- A semana do digest é a de calendário (segunda a domingo); quem chama passa as duas datas. O digest global chama esta rota uma vez por curso matriculado.

## Resposta (`IntegrationProgressDto`, lista branca)

- `courseId, courseName, studyFormat` (número: 0 Daily, demais como o enum), `sessionsPerDay, from, to`.
- `weeks[]`, só semanas com Daily concluída em `[from, to]` (data local da conclusão) ou a **semana corrente** (a da próxima Daily por progresso, `DailySequencing.FindNext`; curso todo concluído: a última): `weekNumber, title, isCurrent, project?, dailies[]`.
- `project?`: nulo se a semana não tem projeto; senão `status` (número, como os demais enums da Api: 0 `Pending`, 1 `Submitted`, 2 `Evaluated`), `evaluatedAtUtc?` e `score?`, ambos só quando avaliado. Sem repositório, entrega, feedback nem README. **Desvio da proposta:** o campo é `evaluatedAtUtc`, não `deliveredAtUtc`: o projeto não guarda a data de envio (só `EvaluatedAt`, e nulo nos avaliados antes da Fase 69).
- `dailies[]`: `dailyId, dayNumber, title?, isReinforcement, status, date, completedAtUtc?, score?, penaltyPoints, totalActivities, completedActivities, targets[]`. `targets` só em dia `InProgress` ou `Completed`; `score` e `completedAtUtc` só em dia `Completed` (reforço: `score` nulo); `title` segue a regra do mapa do app.

## `review-sources`: `targetText`

`weakResponses[]` ganhou `targetText` (texto do alvo do dia, já mostrado ao aluno).

## Limites conhecidos

- `date` é a data de exibição da daily, não de liberação: o curso avança por progresso, nunca por calendário. Pra "quando estudou" use `completedAtUtc`.
- `completedActivities` conta atividades com alguma tentativa (mesma regra do mapa do app), não atividades aprovadas.
- `title` da ponte antes da escolha da linguagem do projeto é "Ponte pro projeto" (como no mapa).

## Nunca sai

Conteúdo curado, enunciado, opções, atividades, respostas, repositório e entrega do projeto.

## Verificado

Testes `ProgressTests` e `ReviewSourcesTests`. Ao vivo (Postgres local, usuário descartável em Linux): estrutura, filtro de semanas, intervalo inválido e longo, 403 sem `ler:progresso`, 401 sem token, `targetText` na 2A.

## Verificado depois (Fase 125, 11/12/2026)

Projeto semanal `Submitted` e `Evaluated` (linha inserida por SQL no Postgres local): `status` 1 e 2, `evaluatedAtUtc` e `score` só quando avaliado, URL e feedback do projeto não vazam. Curso em formato sessões (flag trocada por SQL): `studyFormat` 1 e `sessionsPerDay` 3, `review-sources` e `today` respondem 200.

## Não verificado

Dia de reforço e semana de fim de curso ao vivo (só teste unitário); curso em sessões com sessões de verdade (wstg não está no banco local); `notesReviews` com dado real (exige Groq).
