# Focadu — lacunas e onde um agente externo (Muse) poderia ajudar

> Cada item abaixo vem de algo que **não encontrei** no código, ou de algo que o código mostra ser
> manual. As sugestões de uso do Muse são hipóteses minhas, não funcionalidades existentes.

## 1. Bloqueio técnico principal: não há porta de entrada para máquina

- A API só aceita o JWT **em cookie** (`Program.cs`, `OnMessageReceived`). Não há API key, token
  pessoal, OAuth nem escopos (ver `data-and-api.md`).
- Para o Muse ler ou escrever em nome do aluno, hoje ele teria de logar com e-mail e senha e guardar o cookie.
  Isso expõe a senha ao agente e não dá como limitar o que ele faz.
- **O que falta**: um token de integração por usuário, com escopos (por exemplo `ler:progresso`,
  `escrever:notas`), revogável, aceito por `Authorization: Bearer`. Seria uma decisão de produto/segurança do dono.

## 2. Coisas manuais ou repetitivas hoje

| Lacuna | Evidência | Onde o Muse ajudaria |
|---|---|---|
| **Produção de conteúdo é manual e em várias etapas** (ficha, texto, linter, revisão, importação, backup, conferência). Cada dia passa por skills e agentes separados e por aprovação do dono | `.claude/skills/*`, `.claude/agents/*`, `secret/processo/` | Orquestrar o pipeline, lembrar o que falta aprovar, avisar do que está parado (`estado.md` por curso) |
| **Publicação de conteúdo** exige `--confirmar` quando um aluno já respondeu o dia, e isso apaga respostas | `CLAUDE.md` (wstg em 30/11/2026), `ImportCuratedDaysUseCase` | Montar o resumo do impacto antes do dono decidir; nunca decidir sozinho |
| **Feedback dos alunos** só sai por comando (`feedback <curso>`) ou aba do painel; ninguém resume por padrão | `Program.cs` linha 497; `DayFeedback.cs` | Ler o relatório toda semana e propor dias a reabrir |
| **Retenção e uso de IA** são telas que alguém precisa abrir | `/gestao/retencao`, `/gestao/uso-de-ia` | Resumo periódico e alerta de custo ou queda de retorno |
| **Revisão do caderninho** só roda quando o aluno pede | `POST /dailies/{id}/notes/review` | Rotina de revisão espaçada sobre as anotações |
| **Dependência de versão de pacotes e deploy** | `ci.yml`, `deploy.yml`; o commit `8e94298` fixou pacote vulnerável | Acompanhar avisos de segurança |

## 3. Inexistente no produto (e que um agente poderia cobrir)

| Lacuna | O que não achei | Possível papel do Muse |
|---|---|---|
| **Lembrete de estudo** | Nenhum push, e-mail ou WhatsApp de lembrete. Só e-mails de código e de redefinição de senha. `whatsapp-service/` é só um README | Mandar o lembrete no canal que o aluno já usa; decidir o momento pelo histórico |
| **Agenda do aluno** | Nenhuma integração com calendário e nenhum horário de estudo escolhido | Reservar blocos no calendário a partir de `study-calendar` e do ritmo do curso |
| **Plano personalizado** | A ordem é única por curso; o aluno não define meta nem ritmo. A cota de sessões é do curso | Sugerir ritmo e antecipar o reforço pendente, sem mexer na regra do servidor |
| **Resumo de progresso para o aluno** | Há números soltos (Gems, ofensiva, calendário, ranking), sem relatório narrativo | Resumo semanal de "o que você aprendeu, onde errou, o que vem" |
| **Revisão espaçada dos conceitos** | Reforço só dispara por penalidade (3 pontos no dia, 2 dias fracos na semana). Não há agenda de revisão por conceito | Cruzar `newTerms`, notas e erros para propor revisão |
| **Exportar dados do aluno** | Nenhum endpoint de exportação | Gerar o resumo/portfólio a partir das leituras |
| **Webhooks e eventos** | Nada emite evento (dia concluído, ofensiva quebrada, projeto avaliado) | O Muse precisaria consultar por polling, ou o Focadu ganhar webhooks |
| **Autoria de conteúdo por API** | Currículo só entra por arquivo e importador | Ajudar a escrever o JSON, mas a publicação continua passando pelo linter e pelo dono |
| **Teste de frontend** | Sem framework; o `CLAUDE.md` avisa que as sessões automatizadas não veem o navegador | Fora do papel natural do Muse |
| **Preferências no servidor** | Som, limite de gravação, curso escolhido e posição no mapa ficam em `localStorage` | Só relevante se virar preferência sincronizada |

## 4. Incompleto ou fraco hoje

- Analogia "Pra você" (interesses → analogia) **existe e está desligada** por flag; o feedback usa
  interesses, nunca a nota (`CLAUDE.md`).
- Validação do post do LinkedIn é só de formato da URL. Não há checagem de que o post existe.
- O commit de módulo no GitHub nunca foi exercitado contra a API real, e `GITHUB_TOKEN` fica em branco em produção.
- SAST dos repositórios de projeto: não implementado.
- O curso WSTG cobre só os capítulos repassados pela empresa e está sem salas desde 23/11/2026 (`CLAUDE.md`).
- Conteúdo de vários dias do `web-security` ficou de propósito sem diagrama (`secret/curadoria/CURADORIA.md`).
- Partes da Fase 118 e a Fase 119 **não foram vistas no navegador** (`CLAUDE.md`).

## 5. Riscos que o Muse deve respeitar

- **Nota e gabarito são do servidor.** O Muse não deve tentar enviar nota nem ver gabarito antes da resposta.
- **A missão do produto é forçar compreensão sem resposta pronta de IA.** Um agente que responda ao
  aluno no lugar dele vai contra isso. Ajudar a lembrar, planejar e resumir é compatível; resolver
  atividade, não.
- **Dados pessoais.** Respostas por voz, anotações e interesses são do aluno. Qualquer acesso do Muse precisa de consentimento explícito e escopo mínimo.
- **Custo de IA.** Cada chamada ao Groq é medida e pode ser limitada (`AiUsageSettings`); um agente
  que dispare muitas avaliações consome o orçamento. O limite de taxa do grupo "ia" é de 20 por minuto.
- **Conteúdo e produção.** Importar com confirmação apaga respostas de alunos. Não automatizar essa decisão.

## 6. Tabela final

| Funcionalidade | Já existe? | Muse poderia ajudar? | Por quê? |
|---|---|---|---|
| Cadastro, login, perfil, termos | Sim | Pouco | Fluxo curto e feito uma vez |
| Acesso de máquina à API (token, escopos) | **Não** | Pré-requisito | Sem isso o Muse só entra com a senha do aluno |
| Sessão diária com etapas variadas | Sim | Não deve fazer por ele | A missão é forçar compreensão; o agente pode só lembrar e organizar |
| Nota e reforço adaptativo | Sim (servidor) | Leitura apenas | Pode explicar o motivo do reforço; nunca alterar a nota |
| Avaliação por voz (Whisper + LLM) | Sim | Não | Já é IA; duplicar não ajuda |
| Assistente de estudo e tutor de voz | Sim | Parcial | Já existe chat dentro do app; o Muse seria o canal fora dele |
| Caderninho de anotações | Sim | Sim | Pode ler as notas e montar revisão espaçada |
| Revisão de anotações por IA | Sim, sob demanda | Sim | Rodar periodicamente em vez de só quando o aluno clica |
| Revisão espaçada de conceitos | **Não** | Sim | Hoje o reforço só vem de erro, não de calendário de revisão |
| Lembrete de estudo | **Não** | Sim | Não há canal nem horário de estudo no produto |
| Agenda / calendário do aluno | **Não** | Sim | Existe o `study-calendar`, mas só para exibição |
| Ritmo e meta personalizados | **Não** | Parcial | A regra é do curso; o Muse poderia sugerir, não impor |
| Ofensiva (streak), Gems, badges | Sim | Sim (leitura) | Mensagens de incentivo e aviso de ofensiva em risco |
| Ranking, squads, cheers | Sim | Pouco | É social dentro do app |
| Resumo semanal narrativo do progresso | **Não** | Sim | Só há números soltos |
| Projeto Semanal e repositório no Forgejo | Sim | Parcial | Pode lembrar prazos e ler o README; avaliação continua do servidor |
| Post no LinkedIn | Rascunho sim; verificação só de formato | Parcial | Pode ajudar a revisar o texto; publicar é do aluno |
| Salas práticas (Docker local) | Sim | Parcial | Pode guiar o setup; flags e avaliação são do servidor |
| Webhooks / eventos de saída | **Não** | Pré-requisito para reagir | Sem eventos, só polling |
| Exportação de dados do aluno | **Não** | Sim | Base para portfólio e relatórios |
| Painel de gestão (alunos, turmas, convites) | Sim | Sim (para o dono) | Resumo periódico e alertas |
| Retenção e uso de IA | Sim (telas) | Sim | Digest e alerta de custo |
| Feedback dos alunos sobre os dias | Sim (comando e painel) | Sim | Resumir e apontar dias a reabrir |
| Autoria de conteúdo (JSON, linter, importação) | Sim, por arquivo | Sim | Orquestrar o pipeline e lembrar aprovações |
| Publicação em produção de conteúdo | Sim (workflow com dry-run) | Parcial | Só preparar o resumo; aplicar é do dono |
| Notificação por WhatsApp | **Não** (só README) | Sim | Seria o canal natural de lembrete |
| SAST dos repositórios de projeto | **Não** | Talvez | Fora do escopo definido até agora |
