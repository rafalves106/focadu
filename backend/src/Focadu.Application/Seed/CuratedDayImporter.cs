using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Focadu.Domain.Activities;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Exceptions;
using Focadu.Domain.Weeklies;

namespace Focadu.Application.Seed;

/// <summary>
/// Aplica um dia-N.json curado (schema documentado em secret/conteudo/CURADORIA.md, escrito pela
/// skill curar-conteudo) a uma WeeklyTemplate - cria o DailyTemplate do dia, os CuratedContents, e
/// as DailyActivity em ordem (QuizOptions e o grafo de RoleplayNodes incluidos). Generico por
/// design: o roteiro real tem 60 dias (ver CURADORIA.md), entao um metodo AddDayN por dia (como o
/// seed fazia antes) nao escala nem e confiavel pra transcrever a mao.
/// </summary>
public static class CuratedDayImporter
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    /// <summary>Le um dia-N.json do disco e aplica - ver Import(WeeklyTemplate, string) pro schema.</summary>
    public static void ImportFile(WeeklyTemplate weeklyTemplate, string jsonFilePath, ProjectLanguage? language = null) =>
        Import(weeklyTemplate, File.ReadAllText(jsonFilePath), language);

    /// <param name="language">
    /// Fase 69: variante de linguagem do dia (a ponte, semana-N/ponte/&lt;linguagem&gt;.json) - mesmo
    /// schema de um dia normal, so que vira um DailyTemplate com Language. Nulo = dia unico.
    /// </param>
    public static void Import(WeeklyTemplate weeklyTemplate, string json, ProjectLanguage? language = null)
    {
        var day = Parse(json);

        var dailyTemplate = weeklyTemplate.AddDailyTemplate(day.DayNumber, language);
        ApplyDay(weeklyTemplate, dailyTemplate, day, json);
    }

    /// <summary>
    /// Hash do conteudo de um dia-N.json (SHA-256 em hexa, com fim de linha normalizado): o importador compara
    /// com <c>DailyTemplate.ContentHash</c> para pular o dia que nao mudou.
    /// </summary>
    public static string ComputeHash(string json)
    {
        // Fase 120: "titulo" e so o nome do dia na lista de aulas - nao conta no hash, pra nomear um dia que ja tem respostas
        // de alunos nao pedir --confirmar (o arquivo sem a linha "titulo" tem o mesmo hash de antes).
        var normalized = global::System.Text.RegularExpressions.Regex.Replace(
            json.Replace("\r\n", "\n").TrimEnd(), "^[ \\t]*\"titulo\"[ \\t]*:[ \\t]*\"(?:[^\"\\\\]|\\\\.)*\"[ \\t]*,?[ \\t]*\n", "",
            global::System.Text.RegularExpressions.RegexOptions.Multiline);
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized))).ToLowerInvariant();
    }

    /// <summary>
    /// Troca o conteudo de um DailyTemplate que ja existe pelo de <paramref name="json"/> (as atividades antigas saem
    /// e as do arquivo entram, hash e molde atualizados). Devolve os Ids dos CuratedContents que as atividades antigas
    /// usavam, pra quem chama remover os que ficaram sem uso. A semelhanca com <see cref="ReimportFile"/> e proposital.
    /// </summary>
    public static IReadOnlyCollection<Guid> ReplaceDay(WeeklyTemplate weeklyTemplate, DailyTemplate dailyTemplate, string json)
    {
        var day = Parse(json);
        if (day.DayNumber != dailyTemplate.DayNumber)
            throw new InvalidOperationException($"dayNumber {day.DayNumber} nao bate com o dia {dailyTemplate.DayNumber}.");

        var previousContentIds = dailyTemplate.Activities.Where(a => a.ContentId is not null).Select(a => a.ContentId!.Value).ToHashSet();
        dailyTemplate.ClearActivities();
        ApplyDay(weeklyTemplate, dailyTemplate, day, json);
        return previousContentIds;
    }

    /// <summary>Le so o cabecalho do dia (numero e molde), sem aplicar nada.</summary>
    /// <summary>Fase 111: "salaDaSessao" do dia-N.json (molde D), ou nulo.</summary>
    public static string? PeekSessionRoom(string json) => Parse(json).SalaDaSessao;

    /// <summary>Fase 123: "newTerms" do dia-N.json (vazio se ausente).</summary>
    public static IReadOnlyList<string> PeekNewTerms(string json) => Parse(json).NewTerms ?? [];

    /// <summary>Fase 120: "titulo" do dia-N.json (nome na lista de aulas), ou nulo.</summary>
    public static string? PeekTitle(string json) => Parse(json).Titulo;

    /// <summary>
    /// Fase 118: "salaEtapa" do dia-N.json (sessao so de sala), ou nulo. Recusa a combinacao invalida: sessao de etapa nao tem
    /// atividades, nem conteudos, nem <c>salaDaSessao</c> (a sala nunca trava a sessao seguinte).
    /// </summary>
    public static (string Room, int Stage)? PeekRoomStage(string json)
    {
        var day = Parse(json);
        if (day.SalaEtapa is null) return null;
        if (string.IsNullOrWhiteSpace(day.SalaEtapa.Sala) || day.SalaEtapa.Etapa is < 1 or > 4)
            throw new InvalidOperationException("salaEtapa: precisa de \"sala\" e de \"etapa\" de 1 a 4.");
        if (day.Activities.Count > 0 || day.CuratedContents.Count > 0)
            throw new InvalidOperationException("salaEtapa: a sessao de etapa nao tem atividades nem conteudos (o dia e so a sala).");
        if (day.SalaDaSessao is not null)
            throw new InvalidOperationException("salaEtapa: nao use salaDaSessao junto (a sala nunca trava a sessao seguinte).");
        return (day.SalaEtapa.Sala.Trim().ToLowerInvariant(), day.SalaEtapa.Etapa);
    }

    /// <summary>Fase 127: tipo e enunciado de cada atividade do arquivo, na ordem (para o <see cref="AnswerKeeper"/>).</summary>
    public static IReadOnlyList<(ActivityType Type, string? Prompt)> PeekActivities(string json) =>
        Parse(json).Activities.Select(a => (a.Type, a.Prompt)).ToList();

    public static (int DayNumber, string? MoldeVersion) Peek(string json)
    {
        var day = Parse(json);
        return (day.DayNumber, day.MoldeVersion);
    }

    /// <summary>
    /// Fase 79: le um dia-N.json/ponte e troca o conteudo de um DailyTemplate que ja existe - as
    /// atividades antigas saem, os conteudos e atividades do arquivo entram (mesmo schema de
    /// Import). Devolve os Ids dos CuratedContents que as atividades antigas usavam, pra quem chama
    /// remover os que ficaram sem uso.
    /// </summary>
    public static IReadOnlyCollection<Guid> ReimportFile(WeeklyTemplate weeklyTemplate, DailyTemplate dailyTemplate, string jsonFilePath)
    {
        try
        {
            return ReplaceDay(weeklyTemplate, dailyTemplate, File.ReadAllText(jsonFilePath));
        }
        catch (InvalidOperationException ex) when (ex.Message.StartsWith("dayNumber"))
        {
            throw new InvalidOperationException($"{jsonFilePath}: {ex.Message}");
        }
    }

    /// <summary>Fase 79: o arquivo ja traz passos de codigo (a ponte no formato "code comigo").</summary>
    public static bool FileHasActivityType(string jsonFilePath, ActivityType type) =>
        Parse(File.ReadAllText(jsonFilePath)).Activities.Any(a => a.Type == type);

    private static CuratedDayJson Parse(string json) =>
        JsonSerializer.Deserialize<CuratedDayJson>(json, JsonOptions)
            ?? throw new InvalidOperationException("Conteudo curado vazio ou invalido.");

    private static void ApplyDay(WeeklyTemplate weeklyTemplate, DailyTemplate dailyTemplate, CuratedDayJson day, string json)
    {
        var contentByRef = new Dictionary<string, Guid>();
        foreach (var content in day.CuratedContents)
        {
            var created = weeklyTemplate.AddCuratedContent(content.Type, content.Title, content.ExternalUrl, content.BodyText);
            created.SetSource(content.Source);
            contentByRef[content.Ref] = created.Id;
        }

        dailyTemplate.SetCurationInfo(day.MoldeVersion, ComputeHash(json), day.Targets?.Select(x => new LearningTarget(x.Id, x.Text)));
        dailyTemplate.SetBridgeMark(day.Ponte);
        dailyTemplate.SetBridgeFormat(day.FormatoPonte);
        dailyTemplate.SetSessionRoom(day.SalaDaSessao);
        dailyTemplate.SetTitle(day.Titulo);
        dailyTemplate.SetNewTerms(day.NewTerms);
        dailyTemplate.SetRoomStage(day.SalaEtapa?.Sala, day.SalaEtapa?.Etapa);

        var declaredTargets = day.Targets?.Select(x => x.Id).ToHashSet();
        for (var i = 0; i < day.Activities.Count; i++)
            AddActivity(dailyTemplate, day.Activities[i], i, contentByRef, declaredTargets);

        // Fase 113: "refaz" substitui o trecho da atividade de codigo anterior - precisa existir uma.
        var firstCode = day.Activities.FindIndex(a => a.Type is ActivityType.CodeStep or ActivityType.Parsons);
        if (firstCode >= 0 && day.Activities[firstCode].Refaz == true)
            throw new DomainException($"Activity #{firstCode}: \"refaz\" no primeiro passo de codigo do dia (nao ha trecho anterior pra refazer).", "refaz_invalido");

        // Fase 86: laboratorio de codigo do dia (depois das atividades: SetLab exige um CodeStep).
        if (day.Lab is not null)
            dailyTemplate.SetLab(BuildLab(day, fileRef => contentByRef.TryGetValue(fileRef, out var id) ? id : null));
    }

    /// <summary>
    /// Fase 86: liga o laboratorio (bloco <c>lab</c>, codigo inicial e opt-out por passo) de um dia-N.json
    /// a um DailyTemplate que JA esta no banco, sem reimportar o dia - quem ja esta no meio do dia nao perde
    /// progresso. Os File do lab sao achados pelo <c>externalUrl</c> entre os CuratedContents da semana. Dia
    /// do arquivo sem <c>lab</c> desliga o laboratorio do template. Devolve true se algo mudou. Idempotente.
    /// </summary>
    public static bool ApplyLab(WeeklyTemplate weeklyTemplate, DailyTemplate dailyTemplate, string jsonFilePath)
    {
        var day = Parse(File.ReadAllText(jsonFilePath));
        if (day.DayNumber != dailyTemplate.DayNumber)
            throw new InvalidOperationException($"{jsonFilePath}: dayNumber {day.DayNumber} nao bate com o dia {dailyTemplate.DayNumber}.");

        var jsonSteps = day.Activities.Where(a => a.Type == ActivityType.CodeStep).ToList();
        var steps = dailyTemplate.Activities.Where(a => a.Type == ActivityType.CodeStep).OrderBy(a => a.OrderIndex).ToList();
        if (jsonSteps.Count != steps.Count)
            throw new InvalidOperationException($"{jsonFilePath}: {jsonSteps.Count} passos de codigo no arquivo, {steps.Count} no banco - reimporte a ponte.");

        var changed = false;
        for (var i = 0; i < steps.Count; i++)
        {
            var starter = string.IsNullOrWhiteSpace(jsonSteps[i].CodeStarter) ? null : jsonSteps[i].CodeStarter;
            var disabled = jsonSteps[i].Lab == false;
            if (steps[i].CodeStarter == starter && steps[i].LabDisabled == disabled) continue;
            steps[i].SetLabOptions(starter, disabled);
            changed = true;
        }

        // As variantes de linguagem da ponte (Python, JavaScript) tem cada uma o seu File com o mesmo
        // externalUrl: o arquivo certo e o que as atividades DESTE dia ja usam; so na falta dele, qualquer um da semana.
        var dayContentIds = dailyTemplate.Activities.Where(a => a.ContentId is not null).Select(a => a.ContentId!.Value).ToHashSet();
        var lab = day.Lab is null
            ? null
            : BuildLab(day, fileRef =>
            {
                var url = day.CuratedContents.FirstOrDefault(c => c.Ref == fileRef)?.ExternalUrl;
                var matches = weeklyTemplate.CuratedContents.Where(c => c.Type == CuratedContentType.File && c.ExternalUrl == url).ToList();
                return (matches.FirstOrDefault(c => dayContentIds.Contains(c.Id)) ?? matches.FirstOrDefault())?.Id;
            });
        if (!SameLab(dailyTemplate.Lab, lab))
        {
            dailyTemplate.SetLab(lab);
            changed = true;
        }

        return changed;
    }

    private static List<TerminalMission> ToMissions(ActivityJson json) =>
        (json.Missions ?? [])
            .Select(m => new TerminalMission(
                m.Title ?? "", m.Prompt ?? "", m.Hints ?? [], m.Note ?? "",
                new TerminalMissionCheck(m.Check?.Command, m.Check?.Output, m.Check?.Probe, m.Check?.State),
                m.Situation, m.Goal, m.Steps))
            .ToList();

    private static List<TerminalCommand> ToCommands(ActivityJson json) =>
        (json.Commands ?? []).Select(c => new TerminalCommand(c.Command ?? "", c.Description ?? "")).ToList();

    /// <summary>
    /// Leva as missoes no terminal de um dia-N.json a um DailyTemplate que JA esta no banco, sem reimportar o dia
    /// (quem esta no meio nao perde progresso): a atividade que falta entra na posicao do arquivo e empurra as
    /// seguintes; a que ja existe so troca as missoes se mudaram. As demais atividades do arquivo e do banco
    /// precisam bater em numero e tipo. Dia do arquivo sem missao nao mexe em nada. Devolve true se algo mudou.
    /// </summary>
    public static bool ApplyMissions(DailyTemplate dailyTemplate, string jsonFilePath)
    {
        var day = Parse(File.ReadAllText(jsonFilePath));
        if (day.DayNumber != dailyTemplate.DayNumber)
            throw new InvalidOperationException($"{jsonFilePath}: dayNumber {day.DayNumber} nao bate com o dia {dailyTemplate.DayNumber}.");

        var jsonOthers = day.Activities.Where(a => a.Type != ActivityType.TerminalMission).Select(a => a.Type).ToList();
        var dbOthers = dailyTemplate.Activities.Where(a => a.Type != ActivityType.TerminalMission).OrderBy(a => a.OrderIndex).Select(a => a.Type).ToList();
        if (!jsonOthers.SequenceEqual(dbOthers))
            throw new InvalidOperationException($"{jsonFilePath}: as outras atividades do arquivo nao batem com as do banco - reimporte o dia.");

        var changed = false;
        for (var i = 0; i < day.Activities.Count; i++)
        {
            if (day.Activities[i].Type != ActivityType.TerminalMission) continue;
            var missions = ToMissions(day.Activities[i]);
            var commands = ToCommands(day.Activities[i]);
            var existing = dailyTemplate.Activities.FirstOrDefault(a => a.Type == ActivityType.TerminalMission && a.OrderIndex == i);
            if (existing is null)
            {
                dailyTemplate.InsertActivity(ActivityType.TerminalMission, i, day.Activities[i].AnswerMode, day.Activities[i].Prompt)
                    .ConfigureTerminalMissions(missions, commands: commands);
                changed = true;
            }
            else if (existing.TerminalMissionsJson != TerminalMissions.Serialize(TerminalMissions.Create(missions), TerminalMissions.CreateCommands(commands))
                     || existing.Prompt != day.Activities[i].Prompt)
            {
                existing.ConfigureTerminalMissions(missions, day.Activities[i].Prompt, commands);
                changed = true;
            }
        }

        return changed;
    }

    /// <summary>Fase 86: o dia-N.json traz bloco lab (usado pelo sync pra nao abrir o arquivo de novo).</summary>
    public static bool FileHasLab(string jsonFilePath) => Parse(File.ReadAllText(jsonFilePath)).Lab is not null;

    // LabConfig e um record com listas: a igualdade de record compara as listas por referencia, entao compara valor a valor.
    private static bool SameLab(LabConfig? a, LabConfig? b) =>
        a is null ? b is null
        : b is not null && a.Runtime == b.Runtime && a.Image == b.Image && a.Entry == b.Entry && a.Command == b.Command
          && a.TimeoutSeconds == b.TimeoutSeconds && a.FileContentIds.SequenceEqual(b.FileContentIds)
          && a.Packages.SequenceEqual(b.Packages) && a.Services.SequenceEqual(b.Services)
          && (a.Setup ?? []).SequenceEqual(b.Setup ?? []) && a.User == b.User;

    private static LabConfig BuildLab(CuratedDayJson day, Func<string, Guid?> resolveFile)
    {
        var lab = day.Lab!;
        var fileIds = new List<Guid>();
        var fileTitles = new List<string>();
        foreach (var fileRef in lab.Files ?? [])
        {
            var content = day.CuratedContents.FirstOrDefault(c => c.Ref == fileRef);
            if (content is null || content.Type != CuratedContentType.File)
                throw new InvalidOperationException($"lab.files: '{fileRef}' nao e um File em curatedContents.");
            fileIds.Add(resolveFile(fileRef) ?? throw new InvalidOperationException($"lab.files: o File '{fileRef}' nao esta nos conteudos da semana."));
            fileTitles.Add(content.Title);
        }

        foreach (var service in lab.Services ?? [])
            if (!fileTitles.Contains(service))
                throw new InvalidOperationException($"lab.services: '{service}' nao e o titulo de um File listado em lab.files.");

        return LabConfig.Create(lab.Runtime, lab.Image, fileIds, lab.Packages, lab.Services, lab.Entry, lab.Command, lab.TimeoutSeconds, lab.Setup, lab.User);
    }

    private static void AddActivity(DailyTemplate dailyTemplate, ActivityJson json, int orderIndex, Dictionary<string, Guid> contentByRef,
        HashSet<string>? declaredTargets)
    {
        // Fase 108: com alvos de t1 a t15, o alvo tambem precisa estar entre os declarados no proprio dia.
        if (json.Target is not null && declaredTargets is not null && !declaredTargets.Contains(json.Target))
            throw new DomainException($"Activity #{orderIndex}: o alvo '{json.Target}' nao esta em targets do dia.", "alvo_invalido");

        Guid? contentId = null;
        if (json.ContentRef is not null)
        {
            if (!contentByRef.TryGetValue(json.ContentRef, out var resolved))
                throw new InvalidOperationException($"Activity #{orderIndex}: contentRef '{json.ContentRef}' nao existe em curatedContents.");
            contentId = resolved;
        }

        // Fase 115 (molde D2): a voz de recuperacao da abertura ("retomaSessao") nao tem leitura na frente; sem conteudo,
        // a resposta de referencia e o unico gabarito.
        if (json.Type == ActivityType.VoiceSummary && contentId is null && string.IsNullOrWhiteSpace(json.ReferenceAnswer))
            throw new DomainException($"Activity #{orderIndex}: VoiceSummary sem contentRef precisa de referenceAnswer.", "voz_sem_referencia");

        var activity = dailyTemplate.AddActivity(json.Type, orderIndex, json.AnswerMode, json.Prompt, contentId, json.ExpectedAnswer);
        if (json.Aposta == true)
            activity.MarkAsBet();
        activity.SetTarget(json.Target);
        if (json.Type == ActivityType.VoiceSummary && (json.ReferenceAnswer is not null || json.Hint is not null || json.Final == true))
            activity.ConfigureVoiceQuestion(json.ReferenceAnswer, json.Hint, json.Final == true, json.Topics);

        if (json.Type == ActivityType.CodeStep)
            activity.ConfigureCodeStep(
                json.CodeSolution ?? "", json.CodeExpectedOutput ?? "", json.CodeRubric ?? "",
                json.CodeStarter, labDisabled: json.Lab == false);

        // Fase 113 (ponte intercalada): marcas do codigo inicial, conferencia e "refaz".
        if (json.Type == ActivityType.CodeStep && (json.CodeMarks is { Count: > 0 } || json.CodeCheck is not null || json.Refaz == true))
            activity.ConfigureBridgeStep(ToMarks(json, orderIndex), ToCheck(json, orderIndex), json.Refaz == true);
        else if (json.Type != ActivityType.CodeStep && (json.CodeMarks is not null || json.CodeCheck is not null || json.Refaz is not null))
            throw new DomainException($"Activity #{orderIndex}: codeMarks, codeCheck e refaz so valem em CodeStep.", "campo_de_codestep");

        if (json.Type == ActivityType.Parsons)
            activity.ConfigureParsons(json.ParsonsFixed, json.ParsonsLines);
        else if (json.ParsonsLines is not null || json.ParsonsFixed is not null)
            throw new DomainException($"Activity #{orderIndex}: parsonsLines e parsonsFixed so valem em Parsons.", "campo_de_parsons");

        if (json.Type == ActivityType.TerminalMission)
            activity.ConfigureTerminalMissions(ToMissions(json), commands: ToCommands(json));

        foreach (var option in json.QuizOptions ?? [])
            activity.AddQuizOption(option.Text, option.IsCorrect);

        foreach (var pair in json.WordMatchPairs ?? [])
            activity.AddWordMatchPair(pair.Term, pair.Definition);

        if (json.RoleplayNodes is { Count: > 0 } nodes)
            AddRoleplayNodes(activity, nodes);
    }

    private static List<CodeMark> ToMarks(ActivityJson json, int orderIndex) =>
        (json.CodeMarks ?? []).Select(m => new CodeMark(m.Linha, m.Tipo switch
        {
            "lacuna" => CodeMarkKind.Lacuna,
            "erro" => CodeMarkKind.Erro,
            _ => throw new DomainException($"Activity #{orderIndex}: codeMarks.tipo '{m.Tipo}' (use lacuna ou erro).", "marca_invalida"),
        })).ToList();

    private static CodeCheck? ToCheck(ActivityJson json, int orderIndex)
    {
        if (json.CodeCheck is null) return null;
        if (json.CodeCheck.Troca is not { Count: 2 })
            throw new DomainException($"Activity #{orderIndex}: codeCheck.troca precisa de 2 textos (de, para).", "conferencia_invalida");
        return new CodeCheck(json.CodeCheck.Troca[0], json.CodeCheck.Troca[1], json.CodeCheck.SaidaEsperada ?? "");
    }

    private static void AddRoleplayNodes(DailyActivity activity, List<RoleplayNodeJson> nodes)
    {
        // Duas passadas: as opcoes referenciam outros nodes por NodeKey (string), mas
        // RoleplayNode.AddOption precisa do Guid do node de destino - so da pra resolver depois
        // que TODOS os nodes ja existem (a ordem no JSON nao e topologica - um node cedo pode
        // apontar pra um definido varias posicoes depois, ver dia-1.json).
        var nodeByKey = new Dictionary<string, RoleplayNode>();
        foreach (var node in nodes)
            nodeByKey[node.NodeKey] = activity.AddRoleplayNode(node.NodeKey, node.Text, node.IsTerminal, node.TerminalQuality);

        foreach (var node in nodes)
        {
            foreach (var option in node.Options ?? [])
            {
                Guid? nextNodeId = null;
                if (option.NextNodeKey is not null)
                {
                    if (!nodeByKey.TryGetValue(option.NextNodeKey, out var target))
                        throw new InvalidOperationException($"Roleplay node '{node.NodeKey}': nextNodeKey '{option.NextNodeKey}' nao existe.");
                    nextNodeId = target.Id;
                }

                nodeByKey[node.NodeKey].AddOption(option.Text, nextNodeId);
            }
        }
    }

    private record CuratedDayJson(
        int DayNumber, List<CuratedContentJson> CuratedContents, List<ActivityJson> Activities, LabJson? Lab = null,
        string? MoldeVersion = null, List<TargetJson>? Targets = null, bool Ponte = false, string? SalaDaSessao = null,
        /// <summary>Fase 113: "intercalada" = ponte intercalada com editor fixo (secret/processo/molde/ponte.md).</summary>
        string? FormatoPonte = null,
        /// <summary>Fase 118: sessao so de sala (dia pratico). Sem atividades; conclui com as tarefas da etapa.</summary>
        RoomStageJson? SalaEtapa = null,
        /// <summary>Fase 120: nome do dia na lista de aulas (fora do hash).</summary>
        string? Titulo = null,
        /// <summary>Fase 123: termos tecnicos novos do dia.</summary>
        List<string>? NewTerms = null);

    private record RoomStageJson(string Sala, int Etapa);

    private record TargetJson(string Id, string Text);

    /// <summary>Fase 86: bloco <c>lab</c> do dia (CURADORIA.md 5.2). Os nomes dos campos seguem o JSON.</summary>
    private record LabJson(
        string? Runtime, string? Image, List<string>? Files, List<string>? Packages, List<string>? Services,
        string? Entry, string? Command, int TimeoutSeconds = 0, List<string>? Setup = null, string? User = null);

    private record CuratedContentJson(string Ref, CuratedContentType Type, string Title, string? ExternalUrl, string? BodyText, string? Source = null);

    private record ActivityJson(
        ActivityType Type, AnswerMode AnswerMode, string? ContentRef, string? Prompt,
        string? ExpectedAnswer, List<QuizOptionJson>? QuizOptions, List<WordMatchPairJson>? WordMatchPairs,
        List<RoleplayNodeJson>? RoleplayNodes,
        string? CodeSolution = null, string? CodeExpectedOutput = null, string? CodeRubric = null,
        string? CodeStarter = null,
        /// <summary>Fase 86: <c>"lab": false</c> tira o passo do laboratorio do dia (fluxo antigo). Ausente/true = usa o lab do dia.</summary>
        bool? Lab = null,
        /// <summary>So em TerminalMission: as missoes do bloco (CURADORIA.md 5.3).</summary>
        List<MissionJson>? Missions = null,
        /// <summary>So em TerminalMission (terminal v3): a cola "Comandos de hoje".</summary>
        List<CommandJson>? Commands = null,
        /// <summary>Molde v1: alvo de aprendizagem (t1 a t15) e dados da conversa por voz.</summary>
        string? Target = null, string? Hint = null, string? ReferenceAnswer = null, bool? Final = null, List<string>? Topics = null,
        /// <summary>Fase 113, CodeStep da ponte intercalada: linhas marcadas do codeStarter, conferencia e "refaz".</summary>
        List<CodeMarkJson>? CodeMarks = null, CodeCheckJson? CodeCheck = null, bool? Refaz = null,
        /// <summary>Fase 113, Parsons: linhas fixas antes e as linhas na ordem certa.</summary>
        List<string>? ParsonsFixed = null, List<string>? ParsonsLines = null,
        /// <summary>Fase 115, molde D2: Quiz de aposta antes da leitura (nao conta erro). "retomaSessao" so o linter le.</summary>
        bool? Aposta = null);

    private record CodeMarkJson(int Linha, string? Tipo);

    private record CodeCheckJson(List<string>? Troca, string? SaidaEsperada);

    private record MissionJson(
        string Title, string Prompt, List<string>? Hints, string Note, MissionCheckJson? Check,
        string? Situation = null, string? Goal = null, List<string>? Steps = null);

    private record CommandJson(string? Command, string? Description);

    private record MissionCheckJson(string? Command, string? Output, string? Probe, string? State);

    private record QuizOptionJson(string Text, bool IsCorrect);

    private record WordMatchPairJson(string Term, string Definition);

    private record RoleplayNodeJson(string NodeKey, string Text, bool IsTerminal, TerminalQuality? TerminalQuality, List<RoleplayOptionJson>? Options);

    private record RoleplayOptionJson(string Text, string? NextNodeKey);
}
