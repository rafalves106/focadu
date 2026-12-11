# Fase 124 - Progresso do curso para o digest da integração (11/12/2026)

Origem: spec "Focadu + Muse", **Fase 3** (digest do aluno), parte do Focadu. Contrato real em `docs/muse-context/fase-3a-progress.md`.
O digest em si (texto, agenda, deduplicação) é do lado do Muse.

## O que mudou
- `GET /api/integration/courses/{courseId}/progress?from=&to=` (`ler:progresso`): dailies da semana com status, título, data e hora de conclusão, nota do dia, pontos de penalidade, atividades e alvos, mais o status do projeto semanal. Lista branca. Caso de uso `GetProgressUseCase`.
- `review-sources.weakResponses` ganhou `targetText`.
- Sem migration.

## Decisões do dono (11/12/2026)
- Semana do digest: calendário, segunda a domingo, America/Sao_Paulo; digest da semana anterior, gerado na segunda de manhã.
- Digest global: junta os cursos matriculados, uma chamada de `progress` por curso, seções agrupadas por curso.
- Projeto: só status, `Score` só quando avaliado, nulo sem projeto; sem README, repositório ou entrega.
- Alvos só de dia em andamento ou concluído; nota só de dia concluído; `newTerms` só de dia concluído.

## Pendências
- O projeto não guarda a data de envio: o campo é `evaluatedAtUtc`. Se o digest precisar de "entregue em", é uma fase com migration (`SubmittedAt`).
- Projeto com dado real, curso em sessões e reforço sem verificação ao vivo.
