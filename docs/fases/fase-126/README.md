# Fase 126 - Vídeos próprios nas sessões (28/12/2026)

Branch `fase-126-videos-no-servidor`. Origem: piloto dos vídeos em Remotion (`secret/produto/rascunhos/videos-remotion.md`).

## O que mudou
- **Conteúdo**: `externalUrl: "/videos/<nome>.mp4"` no `CuratedContent` do tipo Video. Sem domínio, sem migration. YouTube continua valendo.
- **Frontend**: `lib/video.ts` (`fonteDoVideo`) decide entre arquivo próprio e YouTube; `VideoActivity` toca o mp4 no player do
  navegador e mostra "O vídeo não carregou" com "Tentar de novo". `VITE_VIDEOS_BASE_URL` (build) é o host que entrega.
- **Envio**: `tools/videos/scripts/enviar.sh <id>` (`rclone` para o R2; depois baixa pelo endereço público e compara).
- **Linter do dia** (repo secret): link de vídeo que não é `/videos/<nome>.mp4` nem YouTube reprova.
- **`tools/videos/`**: projeto Remotion, sessões 40 e 43 do wstg.

## Onde os vídeos ficam, e por quê
- **Postgres, não**: cada deploy e cada publicação fazem `pg_dump` do banco inteiro; ~280 MB de mp4 (94 sessões x ~3 MB) entrariam em toda cópia.
- **Disco da VM, não**: o site sai pelo túnel da Cloudflare, e os termos do CDN (Free, Pro e Business) não permitem servir vídeo
  próprio por ali sem um serviço pago deles.
- **Cloudflare R2, sim** (decisão do dono, 28/12/2026).

## Preço e regras do R2 (lidos em 28/12/2026)
- Grátis por mês: 10 GB, 1 milhão de operações de escrita (classe A) e 10 milhões de leitura (classe B). Saída de dados não é cobrada.
- Acima disso: US$ 0,0185 por GB-mês (novo preço; era 0,015), US$ 4,50 por milhão de A, US$ 0,36 por milhão de B.
- Produção exige domínio próprio numa zona da mesma conta; o `r2.dev` tem limite de acesso e é só para desenvolvimento.
- Os termos do CDN citam a Developer Platform entre os serviços que podem servir vídeo, e os termos dela incluem o R2. O blog da
  Cloudflare diz isso com o R2 citado. A página de documentação sobre vídeo só recomenda o Stream e não cita o R2.
- Fontes: https://developers.cloudflare.com/r2/pricing/ , https://developers.cloudflare.com/r2/buckets/public-buckets/ ,
  https://www.cloudflare.com/service-specific-terms-application-services/ ,
  https://www.cloudflare.com/service-specific-terms-developer-platform/ , https://blog.cloudflare.com/updated-tos/

## Configurar (uma vez, pelo dono)
1. Painel da Cloudflare, R2: ativar e criar o bucket `focadu-videos`. Deixar o `r2.dev` desligado.
2. No bucket, Settings, Custom Domains: conectar `videos.falveshub.com`.
3. Criar um token de API do R2 com "Object Read & Write" só nesse bucket.
4. `rclone config`: remote `r2-focadu`, tipo `s3`, provider `Cloudflare`, com as chaves do token e o endpoint
   `https://<id da conta>.r2.cloudflarestorage.com`. As chaves ficam só na máquina; nunca no git.

Outro domínio: trocar `VITE_VIDEOS_BASE_URL` no `docker-compose.yml` e definir `FOCADU_VIDEOS_URL` para o envio e o linter.
Não abra o endereço antes do envio: a Cloudflare guarda o 404 por alguns minutos.
Ordem: enviar o vídeo, publicar o app, e só então publicar a sessão.

## Verificação
`tsc`, lint e build do frontend; etapa de vídeo num Chrome sem janela contra a API falsa, com o vídeo vindo de outro host
(1366x768 e 390x844: carrega, avança, toca; estado de erro); `enviar.sh` com destino local; testes do linter.
R2 real: bucket `focadu-videos` e `videos.falveshub.com` ativos, `wstg-43.mp4` enviado e idêntico ao local (28/12/2026).
**Não verificado**: build das imagens Docker (sem Docker nesta máquina), Safari/iPhone, som.

## Pendências
Quem tem o link assiste sem login; legenda; estado de erro não foi desenhado no Figma.
