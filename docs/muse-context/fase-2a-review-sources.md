# Fase 2A — `review-sources` (contrato implementado)

Branch `fase-123-review-sources`. Descreve o código real, não a spec.

`GET /api/integration/courses/{courseId}/review-sources?since=<ISO UTC>` — exige **os dois** escopos `ler:notas` e `ler:progresso` (falta um: 403 `escopo_insuficiente`). Dono sempre pela claim `sub`; sem matrícula no curso: 404 `matricula_nao_encontrada`. Só leitura, sem Groq. `since` é opcional (sem fuso conta como UTC; inválido: 400 `since_invalido`) e filtra notas (por `UpdatedAt`), respostas e revisões; termos novos não filtram.

## Resposta (lista branca, `IntegrationReviewSourcesDto`)

- `notes[]`: `id, dailyId?, weeklyProjectId?, weekNumber, dayNumber?, date, content, tags[], createdAt, updatedAt`.
- `weakResponses[]`: respostas com `score < 80` (`EvaluationPolicy.PassingScore`): `dailyId, dayNumber, weekNumber, isReinforcement, activityType, activityOrder, target?, score, attemptNumber, answeredAtUtc, aiFeedback?, improvementPoints?, correctAnswer?, isReplay, passedLater`. `improvementPoints` e `correctAnswer` só em `VoiceSummary` (devolutiva que o aluno já viu). `aiFeedback` só sai em voz e passo de código (nos outros tipos a rota de resposta grava texto do cliente, então é não confiável). `countsAsMistake` é falso em passo de código, ordenar linhas, Prever e aposta. `passedLater` = tentativa posterior da mesma atividade passou.
- `newTerms[]`: `dailyId, dayNumber, weekNumber, title?, terms[]`, só de dias `Completed` (decisão do dono, Fase 2: num dia em andamento o termo pode ser a resposta de um Quiz ou Cloze ainda não respondido) e que não são reforço.
- `notesReviews[]`: `dailyId, dayNumber, weekNumber, reviewedAtUtc` (só a data; o texto da revisão não sai).

## Nunca sai

Enunciado, opções, `ExpectedAnswer`, gabarito de atividade não respondida, transcrição, código ou saída colada do aluno, solução de passo de código.

## `newTerms` no banco

Nova coluna `DailyTemplates.NewTermsJson` (migration `Fase123TermosNovosDoDia`), preenchida pelo importador. Dia já importado com o mesmo hash ganha os termos no próximo `importar` (caminho do título, Fase 120), sem apagar respostas.

## Verificado

Ao vivo, com a Api e o Postgres locais (migration aplicada, usuário descartável matriculado em Linux): token com os dois escopos 200; só `ler:notas` ou só `ler:progresso` 403 `escopo_insuficiente`; sem token, cookie sem Bearer e token em rota do app 401; curso sem matrícula 404; `since` no futuro esvazia notas, erros e revisões. O JSON não contém enunciado, opções, gabarito, transcrição nem solução. `importar` de dia com hash igual preenche `NewTermsJson` sem tocar em respostas. Testes: `ReviewSourcesTests`.

## Não verificado

`notesReviews` com dado (a revisão de notas chama Groq), dia de reforço e `voice` com devolutiva real, e `newTerms` com a regra Completed ao vivo (só em teste unitário; a verificação ao vivo acima foi feita com `InProgress` e `Completed` ainda permitidos).
