# Vídeos das sessões (Remotion)

Vídeo curto (1min30 a 2 min) que abre o assunto da sessão, antes da leitura. Decisões e roteiro fixo:
`secret/produto/rascunhos/videos-remotion.md`.

## Preparar (uma vez)

1. `npm install` (Node 22+; precisa de `ffmpeg` no PATH).
2. `python -m venv .venv` e, com ele ativo, `pip install kokoro-onnx==0.7.0 soundfile==0.14.0`.
3. Em `modelos/` (não versionado, ~350 MB), baixar `kokoro-v1.0.onnx` e `voices-v1.0.bin` de
   https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

## Fazer um vídeo

1. `demos/<id>.mjs`: executa o mecanismo de verdade. Nada vai para a tela sem ter rodado; a saída vai para o log do dia.
2. `roteiros/<id>.json`: cena -> frases narradas. Só termos já ensinados ou novos na sessão.
3. `npm run narrar <id>`: gera a voz e as durações. Confira os fonemas impressos.
4. `src/sessoes/<id>.tsx`: as cenas, com cada animação presa ao início de uma frase (`ini`). Registrar em `src/index.tsx`.
5. `npm run tipos` e `npm run quadros <id>`: tipos e folha de quadros em `saida/`.
6. `npm run video <id>`: `saida/<id>.mp4`, 720p, volume nivelado.

7. `bash scripts/enviar.sh <id>`: manda o mp4 para o R2 com o `rclone` (só com ok do dono). No dia, use
   `"externalUrl": "/videos/<id>.mp4"`. A configuração do bucket está em `docs/fases/fase-126/README.md`.

Voz: Kokoro `pf_dora` (Apache 2.0), local. Remotion é grátis para pessoa física e empresa de até 3 funcionários.
