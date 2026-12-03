# Fase 117 - Salas por capítulo (sem voz, escada de dicas, abas Anexos e Cheat sheet)

Origem: o dono deu nota 1 à sala da sessão 22 do wstg (03/12/2026) e decidiu uma sala por capítulo, sem voz, com o comando
fora da pergunta. Plano e fichas em `secret/processo/cursos/wstg/salas/` (`plano-salas-por-capitulo.md`,
`coleta-de-informacoes/ficha.md`, `configuracao-e-implantacao/ficha.md`); molde em `secret/processo/molde/sala.md`.
Telas no Figma `Redesign - Focadu`, página "Salas práticas (proposta)" (nodes 125:1856, 125:2173, 125:2485, 127:1987, 127:2351,
127:2715; componentes Sala/Abas 123:1877 e Sala/Dica 123:1887), aprovadas em 03/12/2026. Celular: sem tela nova.

## O que mudou
- **Sala sem voz** = nenhuma tarefa tem `audio` no sala.json. A flag certa fecha a tarefa (`RoomProgress.IsTaskDone`), a sala termina na
  flag da última (`CompleteIfNoFinal`) e `Room.HasVoice` é falso. Sala com voz (Fase 110) segue igual; misturar as duas é recusado.
- **Escada de dicas:** `RoomTaskResult.HintsUsed` + `POST /api/rooms/{id}/tasks/{taskId}/hint` (`RevealRoomHintUseCase`). Na sala
  sem voz o DTO só traz as dicas já pedidas (`Hints`), com `HintCount` e `HintsUsed`; depois da flag a escada fecha.
- **Campos novos no sala.json:** por tarefa `teste` { id, url? } (etiqueta WSTG), `achado` { texto, resumo? } (o que a flag registra e a
  linha do caderno de achados); na sala `anexos` e `cheatsheet` (lista de { nome, tipo?/resumo?, blocos }, blocos `texto`, `opcoes`,
  `tabela` e `codigo`), guardados como JSON em `Rooms.AttachmentsJson`/`CheatSheetJson` e devolvidos no `RoomStateDto`.
- **Tela:** `GuidedRoomView` (`components/rooms/GuidedRoom.tsx`): introdução, abas Missão/Anexos/Cheat sheet, tarefa com escada, flag
  certa com achado, conclusão; `RoomDocs.tsx` (anexos, cheat sheet, etiqueta do teste). `RoomPage` entrega à tela nova quando `guided`.
- Migration `Fase117SalasSemVoz`. Guia das telas (`guiaTelas.ts`, salas) atualizado.

## Verificação
Build e 978 testes passam (backend); `tsc`, lint e build do front passam. **Não visto no navegador**: layout, rolagem e a escada de dicas
precisam de olho humano na primeira sala importada.

## Falta
Conteúdo: `sala.json`, ambiente (alvo, compose, snapshot) e `teste.sh` das salas 1 e 2; linter da sala (dica com a solução inteira,
teoria até 60 palavras, `formatoResposta` com exemplo); soltar a `salaDaSessao` do dia 27 no roteiro e abrir a sala ao fim da 22 e da 27.
