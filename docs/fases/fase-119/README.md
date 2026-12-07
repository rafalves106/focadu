# Fase 119 - Tutor de leitura por voz (07/12/2026)

Origem: o dono pediu um tutor que lê o texto em voz alta e responde dúvidas sobre ele. Começou como "tutor 3D"; o 3D foi **descartado**
(07/12/2026) e o tutor ficou **dentro da atividade de leitura**. Tela aprovada no Figma `Redesign - Focadu`, página
"Leitura com tutor (07/12)" (`153:2`); a página antiga "Tutor 3D (07/12)" (`145:2`) pode ficar.

## O que mudou

**Backend**
- `Course.Tutor` (`TutorProfile`: nome, persona, idioma, idioma da voz, cor, saudação), guardado em colunas do `Courses` (migration
  `Fase119TutorDoCurso`). Perfil vem do `curso.json`, bloco `"tutor"` (`nome`, `persona`, `idioma` obrigatórios; `idiomaDaVoz`, `cor`,
  `saudacao` opcionais), e é reaplicado a cada seed/`importar` (`CuratedCourseImporter.ApplyTutor`); bloco inválido derruba a importação
  com o motivo, e curso sem o bloco fica sem tutor.
- `GET /courses/{id}/tutor` (perfil, sem a persona), `POST /courses/{id}/tutor/chat` (um turno) e `POST /courses/{id}/tutor/transcribe`
  (áudio -> texto, mesmo Whisper das Salas). Só aluno matriculado (`TutorAccess`). Sem histórico no banco: o front manda as últimas trocas
  e o servidor clampa (`ClampHistory`, teto da mensagem 600, do contexto 12000). Passam por orçamento e medição de IA
  (`AiCallType` novo) e pelo limite de taxa.
- `GroqTutorService`: `openai/gpt-oss-120b`, texto livre pensado pra ser falado (até 3 frases, sem markdown), idioma e persona do perfil.
- Testes: `Tutor/TutorProfileTests` (1016 testes no total).

**Front**
- `lib/speechText.ts` (markdown -> texto falável, frases de até 200 caracteres), `lib/useSpeechReader.ts` (voz do navegador, sem token),
  `lib/useTutorChat.ts` (conversa local) e `components/tutor/TutorPanel.tsx`.
- `ReadingActivity`: botão "Chamar tutor" na linha do título (só se o curso tem tutor); o painel lê as seções em ordem e destaca a
  seção lida. `SessionLayout` ganhou `titleAction`, `dock`, `dockOpen` e `onDockClose` (painel ao lado no desktop, folha de baixo no
  celular; nunca junto com as gavetas Notas/Dúvida). `guiaTelas.ts` atualizado.

## Decisões
- Sem 3D, sem histórico no banco, sem streaming da resposta (chega inteira).
- A voz do tutor e a leitura são do navegador (`speechSynthesis`): não gastam token. Só a conversa e a transcrição gastam.
- A fala do aluno cai no campo de texto: ele confere e só então envia.

## Revisão de 07/12/2026 (correções feitas antes de fechar)
- `max_completion_tokens` de 400 podia zerar a resposta (modelo de raciocínio gasta o teto pensando): agora `reasoning_effort: "low"` e 1500.
- Chrome: cancelar a fala com o sintetizador pausado o deixava pausado (a resposta do tutor ficaria muda depois de a leitura pausar sozinha
  pra gravar): `resume()` logo após o `cancel()`. A fala atual também fica numa ref (o Chrome pode coletá-la sem disparar `onend`).
- Resíduos "tutor 3D" em comentários trocados.

## Pendências conhecidas
- A resposta do tutor chega inteira, sem streaming nem cursor como no desenho.
- `accentColor` do perfil é guardado e devolvido, mas o front ainda não usa.
- `GET /courses/{id}/tutor` responde 404 em curso sem tutor (ruído no console; o front trata como "sem tutor").
- O contexto da conversa é o texto da leitura cortado em 12000 caracteres; leitura maior perde o fim sem aviso.
- O contexto vem do cliente e entra como mensagem de sistema (mesmo molde do Suporte Rápido): o aluno só consegue "enganar" o próprio tutor.
- "Seção N de M" no painel conta a caixa de abertura como seção.

## NÃO testado (sem navegador nas sessões automatizadas)
Nada rodou ao vivo: áudio, voz do navegador (pausar, retomar, trocar de fala), microfone, transcrição, resposta do Groq, layout do painel
(desktop, notebook, celular) e rolagem até a seção lida. A migration `Fase119TutorDoCurso` não foi aplicada a um banco. O que passou:
`dotnet build`, 1016 testes, `tsc -b`, `oxlint` (só os 2 avisos antigos de ScrollArea e TodayPage) e `vite build`.

## Como testar ao vivo
1. No repo `focadu-secret`, `conteudo/<curso>/curso.json` de um curso de teste ganha o bloco:
   `"tutor": { "nome": "Foca", "persona": "<objetivo, tom, como corrigir>", "idioma": "pt-BR", "saudacao": "Oi! ..." }`.
   Opcionais: `"idiomaDaVoz"`, `"cor": "#RRGGBB"`.
2. `dotnet run --project backend/src/Focadu.Api -- seed` (ou `importar <curso>`); a Api aplica a migration sozinha no boot; `npm run dev`.
3. Chrome ou Edge, curso matriculado, etapa de leitura: "Chamar tutor" -> Tocar/Pausar/Parar, Gravar, enviar, "Ouvir respostas", Esc,
   "Nova conversa". Ver também o celular (folha de baixo) e um curso sem bloco `tutor` (sem botão).
