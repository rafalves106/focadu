# Fase 125 - Fontes do digest do dono (11/12/2026)

Origem: spec "Focadu + Muse", **Fase 3B** (digest do dono). Contrato em `docs/muse-context/fase-3b-digest-dono.md`. Texto, agenda e deduplicação são do Muse.

## O que mudou
- `GET /api/admin/feedback-report?courseId=&from=&to=` (admin, só leitura): clareza por dia, travas por tipo de atividade, flags de reabertura e comentários sem identificação. Caso de uso `AdminFeedbackReportUseCase`, reaproveita `FeedbackReport.Build`; repositório ganhou `ListEntriesByCourseAsync`.
- `GET /api/admin/ai-usage` ganhou `from`/`to` (período `custom`, até 92 dias).
- Sem migration, sem token novo, sem Groq.

## Decisões
Ver o doc do contrato: Muse guarda a retenção da semana anterior, sinais de operação fora, `SubmittedAt` adiado.

## Verificação ao vivo das Fases 123 e 124
Projeto `Submitted`/`Evaluated` e curso em sessões conferidos (linhas e flag por SQL). Corrigido o doc da 3A: `status` do projeto é número (0/1/2).

## Pendências
Dia de reforço, semana de fim de curso, sessões reais e `notesReviews` com dado seguem sem verificação ao vivo (a última exige Groq). Risco aceito pelo dono: validar no dia a dia em produção.
