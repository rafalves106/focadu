# Fase 3B — fontes do digest do dono (contrato implementado)

Branch `fase-125-digest-dono`. Descreve o código real. O digest do dono **não usa token de integração**: lê só `/api/admin/*`, com a sessão de cookie do admin (`AdminAccessGuard` confere o papel no banco a cada chamada). Token `ler:*` em `/api/admin/*` dá 401/403. Coleta manual; automatizar é mini-fase futura (spec, Fase 3).

## Fontes

| Seção do digest | Rota | Obs. |
|---|---|---|
| Feedback que pede ação | `GET /api/admin/feedback-report?courseId=&from=&to=` (**nova**) | uma chamada por curso |
| Retenção D1/D7/D30 | `GET /api/admin/retention?courseId=` (já existia) | foto de agora, sem histórico |
| Custo de IA | `GET /api/admin/ai-usage?from=&to=` (**ganhou `from`/`to`**) | `byType` traz `NotesReview` separado |
| Sinais gerais | `GET /api/admin/overview` (já existia) | ativos 7d/30d, conclusões por dia, custo do mês |

## `feedback-report`

`courseId` obrigatório. `from`/`to` são datas locais (`yyyy-MM-dd`, America/Sao_Paulo, as duas pontas incluídas), filtradas pelo `UpdatedAt` do feedback. Padrão: `to` = hoje, `from` = `to` − 6. `from > to`: 400 `intervalo_invalido`; mais de 92 dias: 400 `intervalo_muito_longo`; curso inexistente: 404 `curso_nao_encontrado`; não admin: 403 `acesso_negado`.

```
{ courseId, courseName, from, to, total,
  days[]: { weekNumber, dayNumber, title?, count, averageClarity, badCount, stuckByType: { "Quiz": 2 } },
  reopenFlags[]: string,
  comments[]: { weekNumber, dayNumber, clarity, stuckActivityType?, comment, updatedAtUtc } }
```

- `reopenFlags` são as mesmas regras do comando `feedback <curso>` (clareza média da semana < 4, 3 dias seguidos de trava no mesmo tipo, 2 feedbacks ruins no dia), mas **calculadas só sobre o período pedido**: numa janela de 7 dias a "média da semana" é a das respostas daquela janela. Pra regra cheia, passe um intervalo maior.
- `comments` é o texto livre do aluno (até 1000 caracteres), **sem nome, e-mail nem id**. É texto de terceiro: o Muse trata como dado, nunca como instrução.
- `title` vem do `DailyTemplate.Title`; nulo em dia sem título.

## `ai-usage` com `from`/`to`

Sem `from`/`to` nada muda (`period` = `7d`, `30d` ou `mes`). Com os dois, vale o intervalo e `period` na resposta é `custom`; `period` é ignorado. Só um dos dois: 400 `intervalo_incompleto`. Mesmas regras de `intervalo_invalido` e `intervalo_muito_longo` (92 dias). A resposta é a mesma de antes. `fromUtc`/`toUtc` mostram a janela real (meia-noite local em UTC, fim exclusivo).

## Decisões (dono, 11/12/2026)

- Variação de retenção contra a semana anterior: o **Muse** guarda o número da semana passada. O Focadu não guarda histórico (`retention` é calculado na hora).
- Sinais de operação (ofensiva quebrada em massa, dias com erro concentrado) ficam fora da primeira entrega; só o `overview`.
- `SubmittedAt` do projeto semanal: **não** abrir fase agora; reavaliar se o digest do aluno sentir falta de "entregue em".

## Verificado

Testes `AiUsageCustomRangeTests`. Ao vivo (Postgres local, admin e aluno descartáveis, feedbacks inseridos por SQL): janela de 7 e 30 dias filtra pelo `UpdatedAt`, flags, comentário sem identificação, `title` nulo, 400 de intervalo, 400 de `courseId` ausente, 403 pro aluno comum, 401 sem login; `ai-usage` com `custom` batendo com o `7d` da mesma janela.

## Risco conhecido

`ai-usage` e `retention` sem uso real na janela (banco local sem chamadas de IA): o formato foi conferido, os números não. Teste real será no dia a dia, em produção.
