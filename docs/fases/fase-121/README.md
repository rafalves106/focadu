# Fase 121 - Token de integração só leitura + aba Integrações (10/12/2026)

Origem: spec "Focadu + Muse" (integração com um agente pessoal externo que lembra, planeja, organiza e resume, sem nunca resolver
atividade). Esta fase é a **Fase 0 da spec**: a porta de entrada de máquina que não existia. Contrato real do backend em
`docs/muse-context/fase-0-token-de-integracao.md` (rotas, escopos, erros, limites, o que foi verificado). Tela aprovada no Figma
`Redesign - Focadu`, página "Redesign v1 - Telas", seção "Fase 121 · Integrações no Perfil" (`171:7925`).

## O que mudou

**Backend**
- `IntegrationToken` (Domain), migration `Fase121TokenDeIntegracao`. Só o hash SHA-256 e o prefixo (`fcd_<8 hex>`) vão pro banco; o segredo
  sai uma única vez, na criação. Validade obrigatória (padrão 90, máx. 365 dias), até 10 ativos por usuário, revogação imediata.
- Esquema de autenticação `IntegrationToken` (Bearer), aditivo ao cookie e só nas rotas `/api/integration/*`, uma política por escopo
  (`ler:today`, `ler:progresso`, `ler:notas`, `ler:gamificacao`). Conta desativada e e-mail não verificado seguem bloqueados.
- Gestão (`POST/GET/DELETE /api/users/me/integration-tokens`) só com a sessão de cookie.
- `GET /api/integration/today` devolve `IntegrationTodayDto` (lista branca, só planejamento): o `/api/today` do app leva a regex de
  conferência das missões de terminal (`check`) e as dicas, que pro agente seriam gabarito.
- Rate limit próprio: 60 req/min por token em `GET /api/integration/*`.
- Testes: `Users/IntegrationTokenTests` (22). Verificação HTTP ao vivo e o que ficou sem verificar: ver o doc do contrato.

**Front**
- `/perfil` ganhou duas abas (`ProfileTabs`): "Você" (o Perfil de sempre) e "Integrações" (`/perfil?aba=integracoes`, `IntegrationsPanel`).
- Lista de tokens (`IntegrationTokenRow`, ativos primeiro), criar (`IntegrationCreateModal`, validação só ao clicar em Criar token),
  segredo (`IntegrationSecretModal`: só fecha por "Concluir" depois de marcar "Guardei o token"; Esc e clique fora não fecham) e
  revogar (`IntegrationRevokeModal`, botão vermelho porque não dá pra desfazer).
- `Modal` ganhou `locked` (sem "Fechar", Esc e véu não fecham). Guia do Perfil (`guiaTelas.ts`) atualizado.

## Decisões a registrar
- Perguntas do desenho que o dono não respondeu, seguidas como estavam no Figma: Integrações como aba do Perfil (não item de menu),
  "Revogar token" em vermelho, revogados e expirados ficam na lista (a API não filtra).
- "Ofensiva" e "badges" aparecem como "sequência" e "troféus" pro aluno (vocabulário do redesign).

## Pendências
- Título do dia no `today` da integração (a Fase 1 da spec pede; o `DailyStateDto` não tem).
- Fases 1 a 3 da spec (lembrete e agenda, revisão espaçada, digest) são majoritariamente do lado do Muse.
- **Front não visto no navegador** (sessões automatizadas não têm navegador). Sem conferir: layout nas 3 larguras, celular (os modais
  do celular viram gaveta de baixo no Figma; no código seguem o `Modal` centralizado), quebra do segredo em duas linhas (`break-all`),
  foco e leitor de tela, e o botão Criar token abaixo de `xl` (fica no topo da lista, fora do desenho).
