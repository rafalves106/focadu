# Fase 0 — Token de integração só leitura (contrato implementado)

Branch `fase-121-token-integracao`. Este arquivo descreve o código real, não a spec.

## Token

- Formato: `fcd_<8 hex>_<43 chars base64url>` (32 bytes de CSPRNG). O prefixo `fcd_<8 hex>` (12 chars) não é secreto: aparece na tela e serve de busca.
- Guarda-se só `SHA-256` em hex (`TokenHash`) e o prefixo. A busca é pelo prefixo (índice único) e a conferência é do hash em tempo constante (`FixedTimeEquals`).
- Nunca se confunde com o JWT de sessão (que começa com `eyJ`): formato errado cai em 401 sem tocar o banco.
- Validade: obrigatória, padrão 90 dias, de 1 a 365. Máximo de 10 tokens ativos por usuário.
- Auditoria: `CreatedFromIp`, `LastUsedAtUtc`, `LastUsedFromIp` (o último uso é gravado no máximo a cada 5 min). O segredo nunca é logado nem gravado.

## Escopos (só leitura)

| Escopo | Libera |
|---|---|
| `ler:today` | `GET /api/integration/today?courseId=` (resumo de planejamento, ver abaixo) |
| `ler:progresso` | `GET /api/integration/enrollments/me`, `GET /api/integration/users/me/study-calendar` |
| `ler:notas` | `GET /api/integration/courses/{id}/notes` (mesmos filtros `from,to,q,tag,dailyId`) |
| `ler:gamificacao` | `GET /api/integration/users/me/gamification` |

As rotas chamam os mesmos casos de uso do app. O usuário vem sempre da claim `sub` do token.

## `today` da integração não é o `today` do app

O `/api/today` do app leva, pro navegador, as missões de terminal com `check` (a regex do comando certo) e as dicas, que citam o comando. Pro agente isso é gabarito. Por isso `/api/integration/today` devolve `IntegrationTodayDto`, uma lista branca: `id, dayNumber, weekNumber, isLesson, session, title, targets, date, status, isReinforcement, accessMode, pendingReinforcementDailyId` e, por atividade, só `type, orderIndex, status, target`. Sem enunciado, opções, dicas, missões, passo de código, solução nem respostas do aluno. `title` (Fase 122) é o nome do dia (`Template.Title`) ou, sem ele, o título da leitura; `targets` são os alvos de aprendizagem (`id`, `text`). No reforço, os dois vêm do dia de origem; `title` vem nulo e `targets` vazio em dia antigo sem leitura. `weekNumber` e `isLesson` (curso de aulas soltas: dizer "Aula", não "Dia N") valem também em `WeekPendingClosure` (semana esperando projeto). `session` (só curso em sessões, senão nulo) traz `completedToday`, `perDay` e `pendingRoom` (id, slug, título, tempo, máquina; sem conteúdo da sala). O `study-calendar` ganhou `studiedAt` ("HH:mm" local da última conclusão do dia) em cada dia estudado.

## Gestão (só com a sessão de cookie; o token de integração não abre estas rotas)

| Rota | Efeito |
|---|---|
| `POST /api/users/me/integration-tokens` `{ name, scopes[], expiresInDays? }` | Cria; devolve `{ token: {...}, secret }` com `Cache-Control: no-store`. O `secret` só existe nesta resposta. |
| `GET /api/users/me/integration-tokens` | Lista (id, name, tokenPrefix, scopes, createdAtUtc, expiresAtUtc, lastUsedAtUtc, revokedAtUtc, status: `ativo`/`expirado`/`revogado`). Sem segredo nem hash. |
| `DELETE /api/users/me/integration-tokens/{id}` | Revoga (204). Idempotente. Token de outro usuário: 404. |

## Erros

| Situação | Status | `error` |
|---|---|---|
| Sem Bearer, formato errado, hash errado, expirado, revogado | 401 | `nao_autenticado` |
| Conta desativada | 401 | `conta_desativada` |
| E-mail não verificado (com `Signup:EmailVerification` ligada) | 403 | `email_nao_verificado` |
| Token válido sem o escopo da rota | 403 | `escopo_insuficiente` |
| Rate limit | 429 | `muitas_requisicoes` |
| Escopo desconhecido / sem nome / validade fora da faixa / 10 ativos | 400 | `token_integracao_*` |

## Limites

- Rate limit próprio: 60 req/min por token em `GET /api/integration/*` (balde pelo prefixo do Bearer; sem token válido cai no IP). Separado de login, conta e IA.
- Autenticação aditiva: esquema `IntegrationToken`, só nas políticas `integration:<escopo>`. O cookie e o JWT não mudaram (o JWT segue lendo só o cookie, nunca o header `Authorization`).

## Verificado

Testes de domínio e do gerador (`IntegrationTokenTests`). Ao vivo, com a Api local e Postgres, com usuários descartáveis matriculados no curso Linux:

- escopo certo 200; sem escopo 403; 1 caractere alterado, JWT de sessão como Bearer, cookie nas rotas de integração e token nas rotas do app 401; token não abre a gestão de tokens;
- expirado 401; conta desativada 401 (reativada 200); revogado 401;
- e-mail não verificado via Bearer 403 `email_nao_verificado` (com `Signup__EmailVerification=true`), igual ao cookie;
- rate limit: 70 chamadas seguidas deram 59 × 200 e 11 × 429;
- `today` da integração: nenhum campo de enunciado, `check` ou dica; `gamification`, `enrollments`, `study-calendar` e `notes` devolvem só os dados do dono;
- o segredo não aparece na listagem nem no log da Api.

## Não verificado

- Tela "Integrações" no `/perfil` (aguarda Figma e aprovação).
- Notas: só a lista vazia foi vista (o usuário de teste não tem nota).
- Não há teste automatizado de HTTP (o projeto de testes não tem host de Api, por convenção): a verificação acima foi manual, com `curl`.
