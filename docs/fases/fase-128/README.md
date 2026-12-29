# Fase 128 - Login de 30 dias (29/12/2026)

Branch `login-30-dias`. Origem: o dono voltava para a tela de login no meio do estudo, no app desktop.

## O que mudou
- **Validade**: token e cookie `focadu_auth` passam de 7 para 30 dias (`JwtTokenService.Expiration`, usado nos dois).
- **Renovação com o uso**: `GET /auth/me`, que o site e o app chamam ao abrir, troca o cookie quando o token tem mais de 1 dia. O login
  só cai depois de 30 dias sem abrir. Cookie antigo, de 7 dias, vira de 30 na próxima abertura.
- **App desktop** (fora deste repositório): só encerra a sessão quando o servidor responde `nao_autenticado` ou `conta_desativada`, ou
  quando o aluno sai. Antes, qualquer passagem da parte web por `/login` apagava a sessão guardada.

Sem migration e sem tela nova. Limite que já existia: o token não é revogado no servidor ao sair, então uma cópia dele vale até vencer
(agora 30 dias). Desativar a conta continua derrubando na hora.

## Verificação
- `JwtTokenServiceTests`: quando renova e a validade do token.
