# Fase 123 - Fontes de revisão espaçada para a integração (11/12/2026)

Origem: spec "Focadu + Muse", **Fase 2A** (rota de leitura da revisão espaçada). Contrato real em
`docs/muse-context/fase-2a-review-sources.md`. A fila, a prioridade, os intervalos e a conversa de revisão são do lado do Muse.

## O que mudou

- `GET /api/integration/courses/{courseId}/review-sources?since=` (escopos `ler:notas` **e** `ler:progresso`, via `RequireIntegrationScopes`).
  Lista branca (`IntegrationReviewSourcesDto`): notas com data e tags; respostas com nota abaixo de 80 (nota, alvo, feedback que o aluno
  viu, `isReplay`, `passedLater`, `countsAsMistake`); `newTerms`; datas das revisões do caderninho. Reaproveita `IEnrollmentRepository`,
  `IWeeklyRepository`, `INoteRepository` e `INotesReviewRepository`. Sem Groq, sem escrita.
- `DailyTemplate.NewTermsJson` (migration `Fase123TermosNovosDoDia`): o importador agora guarda os `newTerms` do dia-N.json. Dia já importado
  com o mesmo hash ganha os termos no próximo `importar`, sem apagar respostas (mesmo caminho do título, Fase 120).
- Testes: `Integration/ReviewSourcesTests`.

## Decisões a registrar

- **`newTerms` só de dia `Completed`** (decisão do dono): num dia em andamento o termo pode ser a resposta de um Quiz ou Cloze ainda não
  respondido. A spec liberava "iniciou ou concluiu"; o dono restringiu.
- **`aiFeedback` só em voz e passo de código.** A rota de resposta dos demais tipos grava `aiFeedback` vindo do cliente (sem validação nem limite);
  expor isso como "feedback que o aluno viu" seria um canal de injeção pro agente (achado da revisão adversarial).
- `Prompt` (enunciado) nunca sai; `correctAnswer` e `improvementPoints` só em `VoiceSummary`.
- `countsAsMistake` falso em passo de código, ordenar linhas, Prever e aposta: nota baixa ali é tentativa, não erro do dia.
- `since` sem fuso conta como UTC (o servidor roda em America/Sao_Paulo).

## Verificado

Testes de domínio e ao vivo com `curl` (Postgres local): escopos (200/403/401/404), `since`, ausência de gabarito, injeção de `aiFeedback` num
Quiz não vaza, backfill de `newTerms` pelo `importar`. Detalhe no doc do contrato.

## Pendências

- `notesReviews` com dado real, dia de reforço e voz com devolutiva real (exigem Groq) sem verificação ao vivo.
- Produção: a migration roda no deploy; os dias de produção só ganham `newTerms` depois de um `publicar-conteudo` (dias `Unchanged` ganham sem
  apagar respostas; os que estão `NeedsConfirmation` não são tocados por esta fase).
- Fases 2B a 2D e 3 da spec são do lado do Muse.
