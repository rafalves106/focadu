---
name: curar-conteudo
description: "Cura UM dia (ou o Projeto Semanal de uma semana, etapas P2 a P6) de um curso da Focadu (Web Security, Linux, Python pra Web Security, Design Patterns, Arquitetura de Software) pelo pipeline do plano de curadoria: texto (D2), linter (D3), revisão de escrita (D4), atividades (D5), validação (D6), revisão editorial (D7) e publicação em produção (D8). Grava em secret/conteudo/<curso>/semana-N/dia-N.json. Exige a ficha do dia aprovada (skill ficha-do-dia). Use quando o usuário pedir para curar, montar ou gerar o conteúdo de um dia, corrigir um dia a partir de uma lista do linter ou do revisor, ou invocar /curar-conteudo."
model: sonnet
effort: medium
metadata:
  version: 2.4.0
---

# Curar um dia

Regras e decisões: `secret/produto/PLANO-CURADORIA.md` (aprovado em 02/10/2026). Se algo divergir, o plano vence. Responda em português do Brasil, direto.

**Um dia por sessão. `/clear` entre dias.** Nunca um mês em lote. Cada etapa lê **só** os arquivos da sua lista; não leia outros dias, o roteiro inteiro, `MESTRE.md`, `ARQUITETURA.md`, `PLANO-CURADORIA.md` nem `processo/arquivo/`.

## Economia de tokens (meta: até ~60 mil de contexto por dia)

- **Leitura do D2 e do D5 = pacote do dia**, um comando só: `node secret/processo/scripts/pacote-dia.mjs <curso> <dia> --etapa d2` (depois `--etapa d5`). Ele extrai dos arquivos-fonte a ficha, os termos do dia no glossário (dos dias anteriores, só os nomes), os assumidos, as regras do molde certo e um esqueleto do dia exemplo (1 peça por tipo). Não abra esses arquivos de novo por fora; o `dia.schema.json` quem confere é o linter.
- **Sessão só de curadoria:** a ficha (D1) roda em outra sessão; infra, workflow e código ficam fora. Modelo Sonnet; esforço médio no D2, baixo no D5/D6.
- **O `dia-N.json` nasce com um `Write` só**, já completo. Correção é `Edit` cirúrgico no trecho apontado. Nada de gerador Python que reemite o dia inteiro a cada ajuste.
- **Saída de comando sempre filtrada:** linter e docker com `| tail -40` ou `grep`; nunca `cat` de JSON ou log inteiro.
- **D2 a D6 rodam no agente `curador`** (Sonnet, poucas ferramentas, contexto inicial menor), e os ajustes pedidos pelo D7 também, em outra chamada dele. A sessão principal só coordena: dispara o `curador`, o `revisor-editorial`, importa (D8) e atualiza o `estado.md`.
- Subagente (D4, D7, D7b) só recebe caminhos, nunca o texto colado.

Slugs: `web-security`, `linux`, `python-websec`. Sem curso claro, pergunte. Molde A (conceito): web-security. Molde B (prática): linux, python-websec.
Molde D (estudo massivo de um guia, sessão + sala): `wstg`, desde 17/11/2026; vem da linha `tipo de molde: D` da ficha.
**Molde D2** (desde 19/11/2026, `tipo de molde: D2` na ficha, `"moldeTipo": "D2"` no dia): tudo do D, e o `processo/molde/molde-d2.md` manda no que muda: 1 ideia e 2 blocos por sessão, vozes de recuperação na abertura (`retomaSessao`, sem `contentRef`), 1 aposta antes da leitura (`"aposta": true`), 1 vídeo próprio antes de cada leitura com mecanismo (mínimo 1; seção "Vídeo" do molde), 1/3 da prática retomando sessões anteriores, pergunta final com 2 tópicos, leitura de 350 a 600 palavras.

## Portões antes de começar

1. A ficha do dia existe e está `ficha ok` em `secret/processo/cursos/<curso>/estado.md`. Sem ela, pare e mande rodar `/ficha-do-dia`.
2. O molde está congelado ou o pedido é um **piloto** autorizado pelo dono (plano, Fase 2). Nenhum dia novo fora disso.
3. **Dia-âncora** (dia 1 do curso ou da semana): cure só ele e pare no D7; depois do D8 (em produção) o dono lê no app e aprova antes de qualquer outro dia da semana. Se reprovar, o ajuste vai para a **ficha**, não para o texto.
4. **Molde D:** a ficha tem `guia-repo:`, linhas `guia:` e a matriz de cobertura do guia, e aponta a ficha da sala da sessão. Sem isso, volte ao `/ficha-do-dia`.

## Etapas

| Etapa | Lê | Faz | Portão |
|---|---|---|---|
| **D2 Texto** | `pacote-dia.mjs --etapa d2` (ficha, glossário do dia, assumidos, linha editorial, regras de leitura, molde B quando for o caso) | Escreve os 3 blocos (A) ou a leitura curta com missões (B), com "Em uma frase" e "O que levar daqui" | D3 |
| **D3 Linter** | nada (script) | `node secret/processo/scripts/linter-dia/src/cli.js <dia.json> --glossario secret/processo/cursos/<curso>/glossario.md --log secret/processo/cursos/<curso>/logs/dia-N.log` | `PASSOU`; senão volta ao D2 (máx. 2 voltas) |
| **D4 Revisão de escrita** | texto + lista de erros do linter | Agente `editor-pedagogico`, passando ficha e lista de erros | rodar o linter de novo |
| **D5 Atividades** | texto final + `pacote-dia.mjs --etapa d5` (regras de quiz, anti-resposta-óbvia, missão no terminal ou guia de voz, esqueleto do dia exemplo) | Conversa por voz, Quiz, Cloze, Ligar Palavras, Roleplay; monta o `dia-N.json` completo | D6 |
| **D6 Validação** | nada (script) | Linter em modo completo, `json.load`, log de execução, verificadores do lab; Haiku só para o que script não pega | `PASSOU`; senão volta ao D5 |
| **D7 Revisão editorial** | (o agente lê) | Agente `revisor-editorial`, em **contexto limpo**, com dia, ficha do dia, ficha do curso, linha editorial e relatório do linter | `aprovado` |
| **D7b Leitura por persona** (só dia-âncora) | (o agente lê) | Um agente em contexto limpo lê o dia como o aluno lê (Reading, missões, atividades) no papel de uma persona do público-alvo e grava `secret/processo/cursos/<curso>/avaliacao-persona-<persona>-dia-N.md` (onde trava, sugestão, prioridade). Personas de referência: usuária de Windows que nunca abriu terminal; pessoa com dificuldade de leitura e ansiedade. Ponto de prioridade alta volta ao D2/D5 antes de o dono ler | sem ponto alto |
| **D8 Publicar em produção** | nada (workflow) | Não existe banco nem app local: o dono testa direto na plataforma em produção. Com o dia revisado (D7), siga a skill `importar-producao`: commit e push do `secret/` só com o ok do dono, workflow `publicar-conteudo` em dry-run (linter + conferência na VM) e, com o ok do dono, `aplicar=true` (backup, importa e confere `Unchanged`). Detalhes em `secret/processo/importador.md` | resumo do job sem erro; marcar `no ar` no `estado.md` |

Estado visível no `estado.md`: `a fazer` → `ficha ok` → `validado` (após D6) → `revisado` (após D7) → `no ar` (após D8, importado em produção, o dono ainda testando) → `pronto` (o dono aprovou no app em produção). Anote também os tokens gastos pelo dia.

### D2 e D5: como escrever

- **Molde A:** 3 blocos de 1 conceito, até 150 palavras cada; cada bloco é um `Reading` próprio em `curatedContents` seguido de um `VoiceSummary` que aponta para ele e para um alvo (`target`). Mais Quiz (3), Cloze (2), Ligar Palavras (1, 4 pares), Roleplay (1, termina em Ideal/Suboptimal/Poor) e a pergunta final por voz com 3 tópicos-pista. Vídeo só como demonstração opcional de até 5 min que o texto não mostra; confirme a URL com `WebSearch`/`--online`, nunca invente.
- **Molde D** (`processo/molde/molde-d.md`): 1 bloco por parte do guia (seção do cap. 2 ou teste do cap. 4), cada um com a sua voz, mais a voz final. O D2 escreve **a partir do trecho do guia que o `pacote-dia.mjs` imprime** (linhas `guia:` da ficha), cobrindo cada linha da matriz de cobertura da ficha com os fatos, números e exemplos do guia; nada de memória. Bloco começa com `Guia: <seção> <nome oficial>` (+ ID no cap. 4); `source` com o link versionado (`/v42/`); seções fixas (`Objetivo / Como testar / O que é achado / Como corrigir` no cap. 4, `O que o guia diz / Na prática` no cap. 2); "Como testar" ensina o passo a passo do guia. 1 Quiz "No guia (seção X), …" por bloco. Sem Projeto Semanal: a prática é a **sala da sessão** (`curar-sala`, modo sessão), que sobe junto com o dia.
- **Molde B:** segue `processo/molde/regras-molde-b.md` (Digite / O terminal responde em blocos separados, silêncio do terminal, "só olha" ou "muda", erro traduzido, ponte Windows com armadilha, até 4 comandos novos, cenário Loja Verde no Linux). Leitura em missões (cada comando: pergunta, nome, exemplo com saída real, o que a saída mostra), `TerminalMission` com 3 a 5 missões (`processo/molde/terminal-mission.md`), Quiz (3), Cloze (2), Ligar Palavras (1), Roleplay como missão. Sem vídeo e sem conversa por voz. Ponte (dia 6): `processo/molde/ponte.md` e `lab.md`.
- Cada item de Quiz/Cloze/voz aponta para um alvo; cada alvo tem texto e pergunta; nenhuma pergunta cobra o que o texto não ensinou.
- Conversa por voz: situação de 2 linhas e 1 pergunta; fala da Focada até 200 caracteres (`processo/guias/GUIA-DE-VOZ-FOCADA.md`); `referenceAnswer` com a resposta correta.
- Schema só com os campos de `dia.schema.json`. Nunca invente chave nova.

## Projeto semanal (P2 a P6)

Quando o pedido for "projeto da semana N": **um projeto por sessão**, depois que os dias e a ponte da semana estão `pronto`. Regras: `PLANO-CURADORIA.md` ("Projeto semanal"), schema em `processo/molde/schema-projeto.md`. Portão: `fichas/semana-N.ficha.md` aprovada (campos `projeto`, `alvos dos dias que o projeto cobra` e critérios de rascunho com alvo). Sem ela, pare e mande rodar `/ficha-do-dia` (S1). **O projeto só cobra o que os dias ensinaram.**

Leia só: a ficha da semana, `schema-projeto.md`, `regras-de-leitura.md`, `GUIA-DE-VOZ-FOCADA.md` e o `dia-6.json` (a ponte, para o código-base partir dela). Nada de outros dias.

| Etapa | Faz | Portão |
|---|---|---|
| **P2 Enunciado** | Escreve `secret/conteudo/<curso>/semana-N/projeto.json` com um `Write` só: `weekNumber`, `title`, `specText` (4 seções fixas: Objetivo, Entregável, Critérios de "pronto", Ferramentas; até 450 palavras; Objetivo até 3 frases; até 6 critérios, 1 frase de até 20 palavras, verificável, cada um com alvo da ficha; até 5 referências por linguagem, só fonte oficial) e `briefing` (3 a 5 falas da Focada de até 200 caracteres, no guia de voz). Linguagem padrão **Python**, sem escolha do aluno | P3 |
| **P3 Linter** | `node secret/processo/scripts/linter-dia/src/projeto-cli.js <projeto.json> --ficha secret/processo/cursos/<curso>/fichas/semana-N.ficha.md` (palavras, seções, critérios, palavras subjetivas, tamanho das falas, alvo existente na ficha) | `PASSOU`; senão volta ao P2 (máx. 2 voltas) |
| **P4 Repositório-modelo rodando** | Monta `semana-N/modelos/python/` (código-base funcionando, 2 ou 3 partes marcadas para o aluno, `README.base.md` com `{{ENUNCIADO}}`); gera o README com `processo/scripts/gerar_readme_modelo.py semana-N` (nunca à mão); **executa de verdade** em `python:3.12-slim` contra o site de laboratório: a versão resolvida passa em todos os critérios, o modelo incompleto falha só nas partes marcadas. Registra em `logs/projeto-N.log` | log sem erro inesperado |
| **P5 Revisão editorial** | Agente `revisor-editorial` em contexto limpo, com `projeto.json`, ficha da semana, linha editorial e log. Reprova critério sem alvo ou que cobra o que os dias não ensinaram | `aprovado` |
| **P6 Importar e publicar** | Direto em produção, sem banco local: skill `importar-producao` com `projeto=so` (dry-run, depois `aplicar=true` com o ok do dono). Publicar o modelo no Forgejo (`publicar_modelo_forgejo.py`) só com ele autorizando. Nunca SQL | dono aprova o enunciado e o projeto rodando |

Estado: anote o projeto numa linha do `estado.md` da semana (`projeto N: enunciado ok / validado / revisado / pronto`) e os tokens gastos. Termine pedindo a aprovação do dono.

## Regras de ouro

- **Leitura fácil manda** (`processo/linha-editorial.md`). **Sem analogia**: nem no texto, nem âncora para analogia.
- **Tudo que é número, comando ou saída foi executado de verdade** em ambiente descartável (`debian:stable-slim` para Linux; `python:3.12-slim` para Python; `dotnet` para C#) e registrado em `secret/processo/cursos/<curso>/logs/dia-N.log`. O linter confere o texto contra esse log. Nunca de memória.
- **Fonte oficial** vai no campo `source` do `curatedContent`, nunca no corpo.
- Termos novos só do `glossario.md`; mesma coisa, mesma palavra.
- Diagrama só quando a estrutura é real (`processo/molde/diagramas.md`); bloco de código até 8 linhas com a saída real logo abaixo.
- `lab` e `TerminalMission` só sobem depois de `verificar.mjs`/`verificar-missoes.mjs` (`processo/scripts/lab`, ou `linter-dia --lab`).
- Todo dia de Linux/Python liga a um uso em segurança, sem ensinar o ataque.
- **Curso de faculdade** (existe `secret/material/<curso>/`, hoje nenhum): texto e atividades seguem a didática do professor do dia (exemplos, listas, ordem e nomes dele); questões e gabaritos do professor são a referência das atividades. A ficha diz quais slides e questões usar (decisão do dono, 12/10/2026).
- Quiz: os 4 critérios anti-resposta-óbvia (`processo/molde/criterios-anti-resposta-obvia.md`); reescreva distratores, nunca a certa.

## Armadilhas já vistas (piloto Web Security Dia 1, 05/10/2026)

Cada uma passou pelo linter e só apareceu na revisão ou no teste no app. Confira no D2/D5, antes do D7:

- **Roleplay começa no nó `start`**, não terminal. Outro nome abria o Roleplay num desfecho (o linter agora reprova).
- **Uma palavra, um sentido no dia.** "Texto" virou ao mesmo tempo "o conteúdo da página" e "a requisição é só texto", e a lacuna ficou ambígua. Escolha outra palavra para um dos sentidos.
- **O exemplo diz quem rodou de verdade.** Saída do `curl` é "um programa de teste mandou", não "o navegador manda". Se o bloco mostra só parte da saída, o texto avisa que é recorte. "A mesma resposta" só com a comparação registrada no log.
- **Nada no código fica sem nome.** Sigla ou número que aparece no bloco (`HTTP/1.1` e `HTTP/1.0`) ganha meia frase ou um "o próximo bloco explica", sem antecipar termo de dia futuro.
- **Uma pergunta por conversa por voz** (não "e por quê? E o que...?"); o Quiz muda o ângulo da voz do mesmo bloco (`processo/molde/regras-de-quiz.md`, "Repetição entre peças").
- **Negrito só nos `newTerms`.** Termo de apoio da ficha leva meia frase, sem negrito.
- **Sem afirmação numérica solta** ("dezenas de requisições") que o log não mostra.
- **Primeiro dia de um curso:** o importador (D8, em produção) exige `conteudo/<curso>/curso.json`; sem ele, crie a partir do `roteiro.md` com `published: false` e avise o dono.

## Correção

- **Cirúrgica:** o linter ou o revisor lista N erros; edite só esses N trechos. Nunca regenere o JSON por causa de um erro.
- Ajuste depois do D7 volta pelo mesmo caminho: edita o JSON, roda D3/D6, importa de novo. **Nada de SQL à mão** nem edição direta no banco. Emergência em produção: SQL permitido, mas no mesmo dia o JSON é corrigido e importado (o SQL vai para `processo/arquivo/`).
- Dia já com respostas de alunos pede `--confirmar` no importador; dia fora do molde v1 é recusado (`--legado` só na transição).

## Referências

- `secret/produto/PLANO-CURADORIA.md`; `secret/processo/linha-editorial.md`
- `secret/processo/molde/`: `molde-v1.md`, `dia.schema.json`, `regras-de-leitura.md`, `regras-de-quiz.md`
- `secret/processo/scripts/linter-dia/README.md`
- `secret/processo/cursos/<curso>/`: `roteiro.md`, `estado.md`, `glossario.md`, `fichas/`
- Agentes: `editor-pedagogico` (D4), `revisor-editorial` (D7 e P5). Skill `ficha-do-dia` (D1/S1).
