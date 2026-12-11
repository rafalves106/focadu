# Prints da Fase 121 (aba Integrações do Perfil), 10/12/2026

Ambiente local (Api :5282, Vite :5173, Postgres local), branch `fase-121-token-integracao`. Script: `tools/capturar-telas/capturar-fase121.mjs` (`node capturar-fase121.mjs [urlBase] [pastaSaida]`; `--limpar` apaga os usuários `muse-captura-%`). Tamanhos: `desktop` 1440x900, `notebook` 1366x768, `celular` 390x844. Os PNGs ficam em `desktop/`, `notebook/` e `celular/` desta pasta (ignorados pelo git). Mesmos 7 nomes nos três tamanhos.

| Arquivo | Rota | Estado | Observação |
|---|---|---|---|
| 01-perfil-aba-voce.png | /perfil | aba Você com as abas novas | Perfil de sempre com as abas Você / Integrações abaixo do "Voltar pro start". No desktop o conteúdo rola dentro da tela (cartão "Últimos 14 dias" cortado no rodapé da viewport). |
| 02-integracoes-lista.png | /perfil?aba=integracoes | 2 ativos, 1 revogado, 1 expirado | Aside (Fala + Como funciona + Criar token) aparece de 1280 em diante; no celular o Criar token fica no topo, acima da lista; a lista rola dentro da tela. |
| 03-modal-revogar.png | idem | modal Revogar (Muse no celular) | Modal centralizado, botão vermelho Revogar token e Voltar. |
| 04-modal-criar.png | idem | modal Criar token vazio | Nome, Vale por (dias) = 90 e 4 escopos. No celular o modal ocupa a viewport inteira e rola. |
| 05-modal-criar-erros.png | idem | Criar token com nome vazio e sem escopo | Erros em vermelho no Nome e nos escopos. No celular a janela abre já rolada (cabeçalho fora da vista). |
| 06-modal-segredo.png | idem | segredo recém-criado, antes de "Guardei" | Mostra um token real de teste (usuário descartável, apagado). Verificado nos 3 tamanhos: Esc não fecha, clique fora não fecha, Concluir desabilitado. |
| 07-integracoes-vazio.png | idem | usuário sem tokens | Cartão "Nada conectado". |

## Diferenças contra o Figma (leitura, nada foi alterado)

Celular (174:8942, 175:8987, 175:9151, 175:9427, 175:9478):
- Os modais no Figma são gaveta de baixo ocupando a largura; no código é o `Modal` centralizado, com margem de 16 px, ocupando quase toda a altura e rolando por dentro. Em 05 o modal abre já rolado e o título some.
- Figma tem o botão "Criar token" abaixo da lista, largura total, verde (primário) no modal; no código abaixo de xl o "Criar token" está no topo, ao lado do título, em botão secundário de largura do texto, e a lista vem depois.
- Figma: selo "Ativo" no canto superior direito do cartão, e "Revogar" abaixo. Código: selo e "Revogar" lado a lado na base do cartão.
- Figma: texto "Expira em ... · usado hoje, 14:32" e linha "Criado em" ausente no celular; código mostra 3 linhas (Lê / Criado + expira / último uso).
- Figma: paginação "1 a 2 de 4 · Mais antigos" mostrando só 2 ativos; código lista todos os tokens de uma vez (revogados e expirados vêm depois, em rolagem).
- Figma: rótulo do campo "Dias" e dica "1 a 365"; código "Vale por (dias)" e "De 1 a 365 · expira em ...". Mensagem de erro do Nome: Figma "Dê um nome ao token."; código "Dê um nome ao token, pra reconhecer depois onde ele está em uso." Erro de escopo: Figma "Marque pelo menos uma coisa para ele ler."; código "Marque pelo menos um."
- Figma: campos Nome e Dias lado a lado até no celular; código empilha. Figma: botão Criar token verde de largura total e texto "Expira em 10/03/2027. O token aparece uma vez só..." abaixo; código: Criar token e Cancelar lado a lado e a frase "O token aparece uma vez só..." espremida numa coluna estreita à direita (ver Bugs).
- Figma tem eyebrow "CRIAR TOKEN" na barra do topo com "Fechar · Esc"; código tem eyebrow "Integrações" e título "Criar token" dentro do cartão.
- Figma tem 5 itens na barra inferior (Hoje, Trilha, Squad, Ranking, Você) e avatar no topo; código mostra 3 itens (Hoje, Trilha, Você) neste usuário de teste, que só tem o Linux e nenhum agente (provável diferença de dado, não da aba).

Desktop (172:7957, 173:8639, 173:8169):
- Figma: linha mostra "Último uso: hoje, 14:32" (ou data); código "Ainda não usado" para nunca usado. Não dá para comparar um token já usado (nenhum foi chamado aqui).
- Figma: barra do topo com Hoje, Trilha, Squad, Ranking e gems/dias; código: só Hoje e Trilha e ícone de avatar vazio (efeito do usuário de teste sem agente e com 1 curso).
- Figma: nome do token em fonte regular no cartão; código usa fonte de título em negrito.
- No mais, a lista de desktop, o aside e o modal de segredo batem em estrutura e textos.

## Bugs vistos (não corrigidos)
- `frontend/src/components/profile/IntegrationCreateModal.tsx`, rodapé do formulário (`flex flex-wrap` com `<p className="min-w-0 flex-1 ...">`): no celular a frase "O token aparece uma vez só, na próxima tela." fica numa coluna de uns 50 px ao lado dos botões, quebrando uma palavra por linha e vazando para fora do cartão (ver celular/04 e 05).
- Mesmo modal no celular: ao clicar em Criar token com erro o conteúdo do modal rola (o clique no botão no fim do formulário leva o scroll), então o print 05 abre sem o cabeçalho. Não é erro de lógica, mas o primeiro erro (Nome) fica fora da vista.

## Não capturado
- Token com "último uso" preenchido (nenhum token chamou a API de integração).
- Erro da Api no modal Criar (limite de 10 ativos) e estado "limite atingido" (botão desabilitado).
- Estado de carregamento e erro de carga da lista.
- Dia a dia com o aside no notebook com modal aberto (apenas lista foi comparada).

## Banco local
Criados 6 usuários `muse-captura-<n>@example.com` (2 por tamanho: com tokens e sem tokens), matriculados no Linux, 4 tokens por usuário com tokens (um revogado pela Api e um com `ExpiresAtUtc` e `CreatedAtUtc` ajustados por UPDATE) mais o token de teste do print de segredo. No fim `--limpar` apagou os usuários e os tokens (0 restantes). Senha só em memória, não gravada.
