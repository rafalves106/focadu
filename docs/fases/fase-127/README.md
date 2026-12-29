# Fase 127 - Reimportar um dia mantendo as respostas, e os vídeos do wstg (28/12/2026)

Branch `videos-wstg-1-a-42`. Origem: o dono quer o vídeo nas sessões que já estão no ar sem perder o progresso dele no curso.

## O que mudou
- **`importar <curso> --manter-respostas`**: troca o dia e passa as respostas e as dicas de código para as atividades novas, na mesma
  transação. Nenhuma Daily recomeça; nota, erros do dia e data de conclusão não mudam. Não combina com `--confirmar`, que descarta.
- **Como o par é feito** (`Seed/AnswerKeeper.cs`): tirando os vídeos, as atividades de antes e de depois precisam ter os mesmos tipos na
  mesma ordem. Se não baterem, o dia é recusado e nada muda. Enunciado alterado não impede, mas aparece na contagem do dry-run.
- **Dia concluído com vídeo novo**: o vídeo sem resposta não entra em "X de Y etapas" (`Daily.ProgressActivities`). Dia em andamento pede o vídeo.
- **Conteúdo usado por reforço**: a importação não remove mais um conteúdo que um dia de reforço ainda usa.
- **Workflow `publicar-conteudo`**: entrada `manter_respostas`, no dry-run e na importação. O backup do banco antes continua.
- **`tools/videos/`**: roteiros em lote (`lotes/`, `scripts/lote.mjs`) e peças prontas; vídeos das sessões 1 a 36, 41 e 42 do wstg.

Sem migration e sem tela nova. Continua valendo: nunca SQL à mão.

## Verificação
- 974 testes, incluindo os que leem o conteúdo do `focadu-secret`.
- Ensaio num Postgres 16 local, com a Api rodando: aluno com a sessão 1 concluída e a 2 em andamento, reimportação das 39 sessões com
  vídeo. 19 respostas antes e 19 depois, idênticas; nenhuma Daily recomeçada; o dry-run seguinte deu 43 sem mudança.
- O ensaio achou um erro que os testes não viam: sem `Ignore` no EF, `ProgressActivities` derrubava a Api no boot. `EfModelTests`
  agora monta o modelo do EF no CI.
- Não conferido em navegador: a tela da sessão concluída com o vídeo no meio.
