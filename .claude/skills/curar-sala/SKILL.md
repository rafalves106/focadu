---
name: curar-sala
description: "Cria uma sala prática (Fase 110, estilo TryHackMe, nada cobrado sem ter sido ensinado; desde 07/12/2026 a sala de capítulo é sem voz, com etapas, cheat sheet e anexos, ver a seção 'Sala de capítulo') de um curso da Focadu: ficha da sala com os ganchos de entrevista (S1, o dono aprova), sala.json (S2), ambiente Kali + alvo (S3), validação pelo importador e teste de verdade no Docker (S4), revisão em contexto limpo (S5) e ajustes. Grava em secret/conteudo/<curso>/salas/<slug>/. Use quando o usuário pedir para criar, montar ou curar uma sala, escrever a ficha de uma sala, ou invocar /curar-sala. Para várias salas sem parar, o orquestrador é secret/processo/scripts/curar-salas-auto.sh (uma sessão limpa por etapa). NÃO cura dia nem projeto (curar-conteudo) e NÃO publica em produção."
argument-hint: "<curso> <slug> [ficha|construir|revisar|ajustar]"
model: sonnet
effort: medium
---

# Curar uma sala prática

Responda em português do Brasil, direto. **A sala do wstg é de capítulo (seção abaixo, vale acima do resto)**; "uma sala por sessão" e o áudio por tarefa são do molde antigo (cursos com voz). Regras da sala: `secret/processo/molde/sala.md`
(leia sempre, é curto). Referência pronta: `secret/conteudo/web-security/salas/lojaserv/` (sala.json + ambiente/).

Caminhos (curso = `web-security`, `linux`, `python-websec`):

| o quê | onde |
|---|---|
| plano e estado das salas | `secret/processo/cursos/<curso>/salas/estado.md` |
| ficha | `secret/processo/cursos/<curso>/salas/<slug>/ficha.md` |
| teste de verdade | `secret/processo/cursos/<curso>/salas/<slug>/teste.sh` (+ `teste.log`) |
| revisão | `secret/processo/cursos/<curso>/salas/<slug>/revisao.md` |
| plano de trilha (ferramenta grande) | `secret/processo/cursos/<curso>/salas/trilha-<ferramenta>.md` |
| conferência do contrato de conteúdo | `secret/processo/scripts/conferir-cobertura-sala.py` |
| sala (vai pro importador) | `secret/conteudo/<curso>/salas/<slug>/sala.json` e `ambiente/` |

Estados no `estado.md`: `a fazer` → `ficha escrita` → `ficha ok` → `validada` → `revisada` → `no ar` → `pronto` (o dono fez a sala no app e aprovou). Atualize
logo depois de cada etapa: um corte nunca pode apagar progresso.

## Sala de capítulo (molde de 03/12/2026, Fase 117/118; vale acima do resto deste arquivo)

Decisões do dono (03/12 e 07/12/2026): **uma sala por capítulo/grupo de testes**, tipo `desafio`, **90 a 120 min, 6 a 9 tarefas**, **sem voz**
(nenhuma tarefa tem `audio`, a sala não tem `fechamento`), teoria de **até 60 palavras** (ou nenhuma), **comando só no cheat sheet e na dica 3** (com
`<alvo>`), dicas em escada (1 direção, 2 ferramenta, 3 sintaxe), `anexos` e `cheatsheet` no `sala.json`, `achado` e `teste` em toda tarefa. No **dia
prático** (grupos novos do plano de 123 sessões) a sala é dividida em **3 etapas** (`etapas`: achar a entrada e a falha; explorar e pegar a flag;
escalar, encadear e relatar), uma por sessão, e a sala **nunca trava** a sessão seguinte (o dia não leva `salaDaSessao`). As salas 1 e 2 (4.1 e 4.2) são
entre sessões, sem etapas. Regras completas em `secret/processo/molde/sala.md`; checklist em `molde/checklist-autoverificacao-sala.md`.

- **Contexto próprio (decisão do dono, 31/12/2026)**: toda sala nova tem empresa, sistema e alvo novos, sem a Vitrine, sem os personagens das sessões e sem nada de outra sala.
  Regra em `molde/sala.md`, "Contexto próprio em cada sala"; vale acima de qualquer trecho deste arquivo que mande usar a Vitrine ou o alvo do curso.
- **Slug**: nome do capítulo em minúsculas com hífen (`identidade-e-autenticacao`), nunca `sessao-N`. `ordem` pela ordem do curso.
- **Ficha (S1)**: no lugar das seções "Áudios" e "Fechamento" da ficha antiga, escreva: **Cadeia** (por tarefa, `elo: o que entrega → onde a próxima usa`),
  **Escada de dicas** (por tarefa, o que cada degrau diz), **Solução de referência** (por tarefa; só no `secret/`, vira `solucoes.json` e o `teste.sh`),
  **Cheat sheet** (ferramentas e opções genéricas, `<alvo>`, sem ligar opção a tarefa), **Anexos** (só o que o ataque usa), **Etapas** (3, com as tarefas de
  cada uma) e a linha **`Sessões do dia prático: A a B`** (o orquestrador gera as sessões de etapa por ela). Mantenha a matriz **sessão → tarefa** do molde, o
  teste de qualidade de 3 perguntas e a seção "Perguntas dos dias (não repetir)". A matriz de cobertura vale para teoria, saída e cheat sheet (não há áudio).
- **Construir (S2 a S4)**: ambiente e `teste.sh` como sempre (o `teste.sh` roda a solução de referência de cada tarefa, confere que nenhuma dica a traz inteira e
  que o caminho sem a opção certa não devolve a flag). Escreva `sala.json` com `teoria` curta, `pergunta` que exige decidir, `formatoResposta` com exemplo do
  formato, `elo`, `achado` { texto, resumo }, `teste` { id }, 3 `dicas`, `cheatsheet`, `anexos` e `etapas`. Escreva também
  `secret/processo/cursos/<curso>/salas/<slug>/solucoes.json` (`{ "<chave>": "<comando de referência>" }`). Linter:
  `node secret/processo/scripts/linter-dia/src/sala-cli.js secret/conteudo/<curso>/salas/<slug>/sala.json --log <teste.log> --solucoes <solucoes.json> --etapas 3`
  (sem `--etapas` nas salas 1 e 2). Ele detecta a sala sem voz sozinho: confere tarefas (6 a 9), teoria (até 60 palavras), formato com exemplo, achado, etiqueta do
  teste, comando pronto na pergunta/teoria/dica 1/dica 2, opção na dica 1 e 2, dica 3 sem lacuna ou com a solução inteira, cheat sheet com o alvo real e número de
  etapas. Depois `RoomContentAllFilesTests` (o importador valida `etapas`).
- **Revisão (S5)**: o `revisor-editorial` (modo sala) recebe, além do pacote de sempre, esta instrução: **"sala sem voz: ignore os itens de áudio e de fechamento;
  aplique estes itens: (1) a tarefa exige decidir ou só executar/contar/copiar? (2) o comando completo aparece em pergunta, teoria, dica 1 ou dica 2? (3) o cheat
  sheet ensina a ler a ferramenta ou resolve a tarefa? (4) cada achado destrava a próxima tarefa e a última entrega a prova? (5) as 3 etapas fecham em pontos
  naturais da cadeia? (6) todo fato que a tarefa exige chegou por sessão, saída ou cheat sheet?"**
- **Leitura por persona (S5b, sala-âncora)**: sem áudio. A persona faz cada tarefa só com o que a sala mostra e diz, por escrito, **qual passo daria e com qual
  ferramenta** antes de abrir dica; onde não sabe decidir, prioridade alta.
- **Sessões de etapa**: com a sala `revisada` e a linha `Sessões do dia prático` na ficha, o orquestrador roda
  `node secret/processo/scripts/gerar-sessoes-etapa.mjs <curso> <slug> <primeira-sessao>` (sem LLM): cria `semana-W/dia-N.json` com
  `{ "moldeVersion": "sala-etapa", "activities": [], "salaEtapa": { "sala": "<slug>", "etapa": K } }`. Essas sessões não têm ficha, curadoria nem revisão; o
  `curar.sh sessoes` só as publica (importar-salas da sala primeiro, com o dono).

## Modo sessão (molde D, `molde/molde-d.md`, antigo: uma sala por sessão, com voz)

**Sessão do molde D2** (ficha do dia com `tipo de molde: D2`): vale a seção "A sala no molde D2: como montar" do `molde/molde-d2.md`, acima do resto: a Vitrine de verdade como alvo, documentos do projeto em `ambiente/kali/projeto/` no desktop do Kali, flag que sai de conferir/contar/cruzar/calcular (nunca de ler uma linha), 3 a 4 tarefas encadeadas, nível 1 só na sala 1, nível 2 nas salas 2 a 5, nível 3 da 6 em diante, áudio sobre o achado e como foi provado.

Sala da sessão N de um curso no molde D (hoje `wstg`): slug `sessao-N`, `tipo: "semana"`, `ordem` = N, **3 a 5
tarefas, 25 a 35 minutos**, linter com `--sessao`. A ficha da sala é escrita junto com a ficha do dia e a matriz de
cobertura usa `ensinado em: dia N, bloco tK` além da teoria. O alvo é o **alvo único do curso**
(`secret/processo/cursos/<curso>/alvo/`): copie-o para `ambiente/alvo/` e acrescente nele (não numa cópia) o que a sessão
pede, para as salas seguintes herdarem. Kali e `iniciar.sh` da LojaServ, como sempre.

## S0. Plano da trilha (só sala de ferramenta grande, portão do dono)

Antes de qualquer ficha de uma ferramenta como nmap ou Burp, liste **todos** os ganchos de entrevista do básico
ao avançado (o que se pergunta numa entrevista de estágio e o que se usa num pentest de verdade) e divida em
salas de 5 a 8 tarefas, uma ideia por tarefa:

```
# Trilha <ferramenta> — <curso>
| sala (slug) | tema | ganchos (números) | nível | pré-requisito | alvo (o que precisa existir) |
## Ganchos (numerados, com a resposta curta)
## Fora da trilha (e por quê)
```

Grave em `trilha-<ferramenta>.md`, ponha uma linha por sala no `estado.md` (estado `a fazer`) e **pare**: o
dono aprova com `Aprovada pelo dono em <data>`. Cada sala da trilha depois passa pelo S1 normal.

## S1. Ficha da sala (portão do dono)

Leia a linha da sala no `estado.md`, o `molde/sala.md` e, se for sala de semana, a ficha da semana
(`secret/processo/cursos/<curso>/fichas/semana-N.ficha.md`). Escreva a ficha, **no máximo 1 página**:

```
# Ficha da sala — <curso>: <Título>
slug: <slug>   tipo: semana|ferramenta|desafio   semana: N (só tipo semana)   ordem: N   pré-requisitos: [slugs]
dificuldade: Fácil|Média|Difícil   minutos: N   máquina: "Kali + <alvo>"
nível: <da primeira tarefa> → <da última>   (régua de níveis do molde/sala.md, pelo ponto do curso em que a sala abre)

## Ganchos de entrevista
Perguntas que o aluno precisa responder de boca no fim (cada uma vira tarefa ou áudio de tarefa).

## Cenário
2 ou 3 frases.

## Alvo
O que roda no alvo (serviços, portas, rotas, versões, arquivos) e por que cada coisa existe.

## Tarefas
| chave | nível | o que o aluno faz | comando esperado | flag (de onde sai) | gancho coberto |

## Matriz de cobertura (contrato de conteúdo do molde)
Todo fato que um áudio ou o fechamento vai cobrar, e onde o aluno o recebe antes de gravar.
| fato cobrado | cobrado em (áudio:<chave> / fechamento) | ensinado em (teoria:<chave> / saída:<chave> / sala:<slug>) |

## Confusões comuns
O que costuma ser confundido nesse tema e em que teoria a sala desfaz (ou "nenhuma").

## Perguntas dos dias (não repetir)
Toda pergunta dos dias citados na matriz (`ensinado em: dia N`): Quiz, Cloze, conversa por voz, Roleplay e
pergunta final, com a resposta em poucas palavras. Sala sem dia citado: "nenhuma".
| dia | tipo | pergunta | resposta curta |

## Áudios
| chave | pergunta (uma só, até 220 caracteres) | o que o gabarito diz (1 a 3 frases) | pergunta do dia mais parecida → ângulo novo (interpretar / decidir / consequência / corrigir) e o que da tela ela usa |

## Fechamento
Molde D2 (sessões): **não escreva fechamento** (decisão do dono, 23/11/2026); escreva só "Sem fechamento por áudio" nesta seção, sem a coluna "fechamento" na matriz. As linhas abaixo valem para as outras salas.
Uma situação de trabalho e uma decisão que junta 2 ou 3 ideias da sala (nunca "resuma a sala"), e o que o
gabarito diz em até 5 frases. Teste: dá para responder em 1 minuto, de boca, sem anotação?

## Riscos
O que pode não funcionar no Docker (permissão, arquitetura arm64/amd64, resposta instável) e o plano B.
```

A matriz é a parte que mais importa: se um fato não tem linha "ensinado em", ele sai do gabarito ou entra
numa teoria. Logo depois dela vem a regra "A sala não repete a sessão" (`molde/sala.md`): um áudio que se
responde repetindo a resposta de uma pergunta do dia, sem nada do alvo, é refeito na ficha; o fechamento não
usa a situação de uma conversa por voz nem do Roleplay do dia. Marque `ficha escrita` no `estado.md` e **pare**: o dono aprova acrescentando a linha
`Aprovada pelo dono em <data>` na ficha. O orquestrador só escreve e aprova ficha com `--fichas-auto` (decisão do dono, 07/12/2026: o orquestrador faz o processo inteiro, sem portão de ficha); sem a flag, a aprovação é do dono.

## S2 a S4. Construir (exige ficha com "Aprovada pelo dono")

1. **Ambiente (S3 antes do texto, porque a flag vem do alvo).** Copie `kali/` e `iniciar.sh` da LojaServ sem
   mudar; escreva `compose.yml` (`name: focadu-sala-<slug>`) e o(s) alvo(s) conforme a ficha e o molde.
2. **Teste de verdade.** Escreva `teste.sh` (modelo no `molde/sala.md`: sobe, roda de dentro do Kali o comando de
   cada tarefa, confere a flag, derruba com `trap`). Rode: `bash teste.sh 2>&1 | tee teste.log`. A primeira
   subida do Kali baixa ~1,5 GB e leva minutos; rode em primeiro plano com timeout longo. Uma saída que muda
   entre execuções (tempo, ordem) não serve de flag: mude o alvo ou a pergunta. Até `TESTE OK`.
3. **sala.json (S2).** Escreva a partir da ficha: teoria (60 a 200 palavras, leitura fácil do dia, cobrindo cada
   linha da matriz que diz `teoria:<esta chave>` e a confusão comum da tarefa, sem a flag escrita), pergunta,
   `formatoResposta`, flag **copiada da saída real do teste**, 3 dicas, áudio (**uma pergunta**, gabarito de 1 a 3
   frases) e, fora do molde D2, fechamento (**uma situação e uma decisão**, ~1 minuto). Regras do molde, seção Tarefa.
   Antes do linter, confira o que o S5 mais reprova: (a) todo fato do gabarito do áudio está na teoria ou na saída do `teste.log` (regra, número e sigla que o dia não ensinou saem); (b) o gabarito responde só a pergunta do áudio, sem a conta inteira nem número que a pergunta não pede; (c) teoria dentro de 200 palavras; (d) quando a próxima tarefa usa uma lista da anterior, a teoria diz "anote os ids"; (e) a pergunta do áudio não é a do dia com outro nome.
4. **Linter (S3, igual ao D3 do dia).** Rode
   `node secret/processo/scripts/linter-dia/src/sala-cli.js secret/conteudo/<curso>/salas/<slug>/sala.json --log secret/processo/cursos/<curso>/salas/<slug>/teste.log`
   (leitura fácil com os limites do dia, uma pergunta por áudio, tamanho dos gabaritos, flag fora da teoria e
   contrato de conteúdo). Até `PASSOU`, no máximo 2 voltas; na 3ª, pare e relate.
5. **Revisão de escrita (S3b, igual ao D4).** Agente `editor-pedagogico` em cada teoria e no cenário, passando a
   ficha e a lista do linter. Aplique e rode o linter de novo até `PASSOU`.
6. **Importador (S4).** Rode
   `dotnet test backend/tests/Focadu.Tests/Focadu.Tests.csproj --filter "FullyQualifiedName~RoomContentAllFilesTests"`
   até passar. Rode o `teste.sh` de novo se mexeu no alvo ou numa flag.
7. Marque `validada` no `estado.md` com a data e a duração do teste.

Decisão que muda escopo (tarefa nova, gancho cortado, outro alvo): **não decida**. Pare com o motivo; a ficha é
do dono.

## S5. Revisão editorial (igual ao D7 do dia: agente `revisor-editorial`, sempre em contexto limpo)

Chame o agente `revisor-editorial` (nunca um agente genérico, nunca quem escreveu) no **modo sala**, passando:
`sala.json`, a ficha da sala, o plano da trilha (se houver), `molde/sala.md`, a linha editorial, a ficha do curso
e o glossário, os `dia-N.json` citados na matriz (`ensinado em: dia N`), o `teste.log`, os arquivos do alvo e a saída do `sala-cli.js` (precisa estar `PASSOU`). Ele grava
`revisao.md` com `aprovado` ou `ajustes`. `aprovado` → `revisada` no `estado.md`.

## S5b. Leitura por persona (igual ao D7b, só sala-âncora)

**Sala-âncora** = a primeira sala de cada trilha e a primeira sala de semana de cada módulo. Um agente em contexto
limpo faz a sala como o aluno faz, na ordem da tela (cenário, teoria, pergunta, dicas, áudio, fechamento), no
papel das personas de referência do dia (quem nunca abriu um terminal; quem tem dificuldade de leitura e
ansiedade), e grava `avaliacao-persona-<persona>.md` na pasta da sala: onde trava, o que não sabe responder no
áudio e no fechamento, sugestão, prioridade. Para cada áudio e o fechamento, a persona **responde de boca, por
escrito, só com o que a sala mostrou**; se não consegue, é prioridade alta. Ponto alto volta ao S2 (ou à ficha)
antes de publicar.

## Ajuste

Aplique a lista do `revisao.md` literalmente, rode S4 de novo (e o `teste.sh` se mexeu no alvo ou numa flag) e
volte o estado para `validada`. No máximo 2 voltas de ajuste por sala; na terceira reprovação, pare e relate.

## Armadilhas já vistas (teste do dono no app)

Cada uma passou pelo linter e pela revisão e só apareceu quando o dono fez a sala. Confira no S2 e no S5.

- **Gabarito com mais do que a pergunta pede** tira nota de resposta certa (nmap-1 `todas`: cobrava `-p-` numa
  pergunta de "por quê"; LojaServ: "esconder a versão", "Location", CORS). Correção de confusão e comando extra
  ficam na teoria. O revisor pergunta, frase a frase: "a pergunta pede isto?".
- **Pergunta e gabarito com palavras diferentes**: "que formato?" com gabarito cobrando "`-oG`" (nmap-1
  `relatorio`, nota 70 com resposta certa). Se o gabarito quer a opção, a pergunta diz "que opção".
- **Duas lições que se cruzam na tela**: a 3306 sai `filtered mysql`; o dono leu "mysql" como fato e concluiu que
  sabia o banco (fechamento, nota 60). Quando a saída junta dois conceitos da sala, a teoria diz numa frase como
  ler os dois juntos.
- **Áudio que é a pergunta do dia com outro nome**: na `sessao-1` do WSTG os três áudios e o fechamento
  repetiam o Dia 1 ("parecia segura", "só o código", "citar a versão", "na véspera do lançamento"); dava para
  responder sem abrir o alvo. O áudio parte do que a tarefa mostrou (`molde/sala.md`, "A sala não repete a sessão").
- **`minutos` de chute**: nmap-1 estimava 50 e levou 16. O tempo vem da leitura por persona ou do teste do dono.
- **Comando que "não funciona" para quem nunca usou**: na nmap-1 o dono achou que o `grep` não funcionou. O `grep`
  devolve a linha inteira (no `.gnmap` o host todo é uma linha, então parece que nada foi filtrado) e diferencia
  maiúscula de minúscula (`ports` ≠ `Ports`). Todo comando novo da sala ganha, na teoria, o que ele mostra e a
  pegadinha mais comum. A leitura por persona roda os comandos com variações de quem erra (minúscula, sem extensão).
- **Da plataforma, não do conteúdo** (registrar e avisar, não contornar na sala): a correção da transcrição já
  mudou o sentido da fala ("não está segura" → "não prova que está segura"; "LojaServ" → "lab"), e o avaliador
  desconta fato certo a mais (TTL na nmap-1 `motivo`).

Relatórios completos: `secret/processo/cursos/<curso>/salas/<slug>/teste-dono.md`.

## Publicação e aprovação do dono (igual ao D8 e ao dia-âncora)

As salas entram no banco só pelo comando `importar-salas <curso> [--sala <slug>]` da Api, na VM (dry-run antes;
`--confirmar` nunca sem o dono), com o `secret/` empurrado. Depois de publicada a sala fica `no ar`; ela só vira
`pronto` quando o dono faz a sala no app e aprova. **Sala-âncora reprovada pelo dono:** o ajuste volta para a
ficha (ou para o molde, se o problema for de regra), e nenhuma outra sala da trilha avança antes. Sem commit
nem push nesta skill.
