# Vídeos das sessões (Remotion)

Vídeo curto (1min30 a 2 min) que abre o assunto da sessão, antes da leitura. Decisões e roteiro fixo:
`secret/produto/rascunhos/videos-remotion.md`.

## Preparar (uma vez)

1. `npm install` (Node 22+; precisa de `ffmpeg` no PATH).
2. `python -m venv .venv` e, com ele ativo, `pip install kokoro-onnx==0.7.0 soundfile==0.14.0`.
3. Em `modelos/` (não versionado, ~350 MB), baixar `kokoro-v1.0.onnx` e `voices-v1.0.bin` de
   https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

## Sessão nova: pelo orquestrador

`bash secret/processo/scripts/curar.sh sessoes <curso> <N>` faz os passos abaixo depois da revisão do dia (lote próprio em
`lotes/<curso>-<N>.mjs`), renderiza e para. Assista aos mp4 em `saida/` e rode de novo com `--videos-aprovados`: ele envia e publica.
Para ajustar, edite o lote e rode sem a flag. Lotes, roteiros e demos novos são commitados à mão, neste repo.

## Fazer vídeos à mão (em lote)

1. `lotes/NN.mjs`: o roteiro de várias sessões, escrito com os atalhos de `lotes/_pecas.mjs` (cena -> frases + peças).
   `t` é a frase em que a peça entra. Peças prontas em `src/pecas.tsx`, ícones em `src/icones.tsx`. Só termos já ensinados ou
   novos na sessão; saída de terminal só executada, copiada do guia ou marcada como ilustração/exemplo do curso.
2. `node scripts/lote.mjs lotes/NN.mjs`: gera `roteiros/<id>.json`.
3. `node scripts/conferir.mjs <ids>`: termo de dia futuro, frase longa, símbolo na fala, ícone, pausa, fecho e duração.
4. `python scripts/narrar.py <ids>`: voz e durações. Confira os fonemas impressos; palavra em inglês vai na fala como se diz
   ("paip láine") e na tela com a grafia certa.
5. `node scripts/quadros.mjs <ids>`: folha com o fim de cada cena em `saida/`. Olhar uma por uma.
6. `node scripts/render.mjs <ids>`: `saida/<id>.mp4`, 720p, volume nivelado.
7. `bash scripts/enviar.sh <id>`: manda o mp4 para o R2 e confere pelo endereço público. No dia, use
   `"externalUrl": "/videos/<id>.mp4"`. A configuração do bucket está em `docs/fases/fase-126/README.md`.

As sessões 40 e 43 são do piloto: cada uma tem o seu `src/sessoes/<id>.tsx` e, em `demos/<id>.mjs`, o mecanismo executado.

Voz: Kokoro `pf_dora` (Apache 2.0), local. Remotion é grátis para pessoa física e empresa de até 3 funcionários.
