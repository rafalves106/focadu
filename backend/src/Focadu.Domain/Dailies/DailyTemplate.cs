using Focadu.Domain.Activities;
using Focadu.Domain.Common;
using Focadu.Domain.Enums;
using Focadu.Domain.Exceptions;

namespace Focadu.Domain.Dailies;

/// <summary>
/// Fase 13: estrutura curricular de um dia (RENAME do antigo `Daily`) - admin-authored, so
/// DayNumber + as DailyActivity que existem naquele dia. Sem Status/Date/PenaltyPoints/etc (isso
/// virou progresso, mora na instancia `Daily` por usuario).
///
/// <c>WeeklyTemplateId</c> e nullable por um motivo especifico: reforco diario (Fase 4) gera
/// atividades dinamicamente, por usuario, copiadas da Daily de origem - nao e curriculo
/// compartilhado. Em vez de dar a `DailyActivity` uma segunda FK opcional (pra Daily-instancia),
/// reforco cria um DailyTemplate "sintetico" (<see cref="CreateSynthetic"/>, sem
/// WeeklyTemplateId, nunca adicionado a nenhuma `WeeklyTemplate.DailyTemplates`) so pra guardar as
/// atividades clonadas - assim toda `Daily` (instancia) sempre tem exatamente um `DailyTemplateId`
/// e todo `DailyActivity` sempre pertence a exatamente um `DailyTemplate`, sem ramificacao no
/// resto do codigo que le `daily.Template.Activities`.
/// </summary>
public class DailyTemplate : Entity
{
    public Guid? WeeklyTemplateId { get; private set; }
    public int DayNumber { get; private set; }

    /// <summary>
    /// Fase 69: linguagem desta variante do dia. Nulo = dia unico, igual pra todo mundo (o normal).
    /// Preenchido so nos dias que existem em uma versao por linguagem - hoje, a ponte pro Projeto
    /// Semanal (6o dia da semana, secret/rascunhos/ponte-teoria-projeto-semanal.md): varios
    /// DailyTemplate com o mesmo DayNumber, um por linguagem, e a Daily do aluno aponta pro da
    /// linguagem que ele escolheu pro projeto (ver Weekly.ChooseProjectLanguage).
    /// </summary>
    public ProjectLanguage? Language { get; private set; }

    /// <summary>Molde do dia no dia-N.json ("v1"). Nulo = dia curado antes do plano de curadoria (02/10/2026).</summary>
    public string? MoldeVersion { get; private set; }

    /// <summary>SHA-256 do dia-N.json que gerou este dia. O importador compara e pula o dia que nao mudou.</summary>
    public string? ContentHash { get; private set; }

    /// <summary>Os 3 alvos de aprendizagem do dia (JSON). Nulo em dia antigo.</summary>
    public string? TargetsJson { get; private set; }

    public IReadOnlyList<LearningTarget> Targets => LearningTarget.Parse(TargetsJson);

    /// <summary>
    /// Fase 111: slug da sala da sessao (dia-N.json "salaDaSessao", molde D). So tem efeito em curso
    /// <see cref="Courses.StudyFormat.Sessions"/>: a sala abre quando esta sessao e concluida e a sessao seguinte so
    /// comeca com ela feita (<see cref="Weeklies.SessionRules"/>). Nulo = sem sala (todo dia dos moldes A, B e C).
    /// </summary>
    public string? SessionRoomSlug { get; private set; }

    /// <summary>
    /// Fase 120: nome do dia (dia-N.json "titulo"), mostrado na lista de aulas do curso em <see cref="Courses.StudyFormat.Lessons"/>.
    /// Nulo = o titulo vem do material de leitura do dia (regra antiga).
    /// </summary>
    public string? Title { get; private set; }

    /// <summary>Fase 123: termos novos do dia (dia-N.json "newTerms", JSON). Alimenta a rota de fontes de revisao da integracao. Nulo = dia sem termos ou importado antes da fase.</summary>
    public string? NewTermsJson { get; private set; }

    public IReadOnlyList<string> NewTerms =>
        string.IsNullOrWhiteSpace(NewTermsJson) ? [] : System.Text.Json.JsonSerializer.Deserialize<List<string>>(NewTermsJson) ?? [];

    public void SetNewTerms(IEnumerable<string>? terms)
    {
        var list = (terms ?? []).Select(t => t?.Trim() ?? "").Where(t => t.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        NewTermsJson = list.Count == 0 ? null : System.Text.Json.JsonSerializer.Serialize(list);
    }

    public void SetTitle(string? title) => Title = string.IsNullOrWhiteSpace(title) ? null : title.Trim();

    public void SetSessionRoom(string? slug) => SessionRoomSlug = string.IsNullOrWhiteSpace(slug) ? null : slug.Trim();

    /// <summary>
    /// Fase 118: sessao so de sala (dia pratico, 1 sala em 3 etapas). Slug da sala e numero da etapa (1 a 4) que esta sessao
    /// cumpre (dia-N.json "salaEtapa"). A sessao nao tem atividades: conclui quando as tarefas da etapa estao feitas
    /// (CompleteDailyUseCase). Nulo = sessao comum. Nunca vem junto com <see cref="SessionRoomSlug"/>: a sala nao trava a seguinte.
    /// </summary>
    public string? RoomStageSlug { get; private set; }

    public int? RoomStageNumber { get; private set; }

    public bool IsRoomStage => RoomStageSlug is not null;

    public void SetRoomStage(string? slug, int? number)
    {
        if (string.IsNullOrWhiteSpace(slug) != (number is null))
            throw new DomainException("salaEtapa precisa de sala e de etapa, ou de nenhuma das duas.", "sala_etapa_invalida");
        if (number is < 1 or > 4)
            throw new DomainException("A etapa da sala vai de 1 a 4.", "sala_etapa_invalida");
        RoomStageSlug = string.IsNullOrWhiteSpace(slug) ? null : slug.Trim().ToLowerInvariant();
        RoomStageNumber = number;
    }

    private readonly List<DailyActivity> _activities = new();
    public IReadOnlyCollection<DailyActivity> Activities => _activities.AsReadOnly();

    /// <summary>
    /// Fase 86: laboratorio de codigo do dia (bloco <c>lab</c> do dia-N.json, CURADORIA.md 5.2). Nulo = sem
    /// laboratorio: todo dia ja curado continua valendo e os passos de codigo seguem no fluxo antigo
    /// (rodar na maquina e colar a saida). Vale pra todos os CodeStep do dia, exceto os com
    /// <see cref="DailyActivity.LabDisabled"/>.
    /// </summary>
    public LabConfig? Lab { get; private set; }

    /// <summary>
    /// Fase 82: dia de ponte - uma variante por linguagem (ponte antiga do Web Security) ou um dia com
    /// passos de codigo ("code comigo", Fase 79) ou marcado no JSON (<see cref="BridgeMark"/>, Fase 98). A 2a forma cobre a ponte dos cursos sem Projeto Semanal
    /// (Linux), cuja linguagem mora na semana (<c>WeeklyTemplate.PracticeLanguage</c>) e nao no dia. Ponte
    /// nao usa analogia de interesse (Fase 80).
    /// </summary>
    public bool IsBridge => BridgeMark || InterleavedBridge || Language is not null || _activities.Any(a => a.Type == ActivityType.CodeStep);

    /// <summary>
    /// Fase 98: o dia-N.json declara <c>"ponte": true</c>. Existe pra ponte que roda em missoes de terminal e nao
    /// tem CodeStep nem Language (Linux, molde B): sem a marca, a trilha a trataria como dia comum.
    /// </summary>
    public bool BridgeMark { get; private set; }

    public void SetBridgeMark(bool value) => BridgeMark = value;

    /// <summary>
    /// Fase 113: o dia-N.json declara <c>"formatoPonte": "intercalada"</c> (secret/processo/molde/ponte.md, "Ponte
    /// intercalada"): abertura, 3 blocos (explicacao, Prever, Fazer...) e voz final, com o editor fixo na tela (molde
    /// Foco dividido). Falso = a ponte "code comigo" (Fase 79) ou a antiga, que seguem como estao.
    /// </summary>
    public bool InterleavedBridge { get; private set; }

    public const string InterleavedBridgeFormat = "intercalada";

    /// <summary>Fase 113: liga o formato da ponte pelo valor de <c>formatoPonte</c> (nulo = formato anterior).</summary>
    public void SetBridgeFormat(string? format)
    {
        if (format is not null && format != InterleavedBridgeFormat)
            throw new DomainException($"formatoPonte desconhecido: '{format}' (o unico e '{InterleavedBridgeFormat}').", "formato_ponte_invalido");
        InterleavedBridge = format is not null;
    }

    /// <summary>
    /// Fase 113: na ponte intercalada todo Quiz e um Prever ("o que este trecho mostra?" antes de rodar). Errar o
    /// Prever nao conta erro do dia, nao vai pro reforco e nao entra na nota (decisao do dono, 18/11/2026).
    /// </summary>
    /// Fase 115: o Quiz de aposta do molde D2 (<see cref="DailyActivity.IsBet"/>) segue a mesma regra.
    public bool IsPrediction(DailyActivity activity) =>
        (InterleavedBridge && activity.Type == ActivityType.Quiz) || activity.IsBet;

    private DailyTemplate()
    {
    }

    internal DailyTemplate(Guid weeklyTemplateId, int dayNumber, ProjectLanguage? language = null)
        : this(dayNumber)
    {
        if (language is { } lang && !Enum.IsDefined(lang))
            throw new DomainException("Linguagem invalida.", "linguagem_invalida");

        WeeklyTemplateId = weeklyTemplateId;
        Language = language;
    }

    private DailyTemplate(int dayNumber)
    {
        if (dayNumber < 1)
            throw new DomainException("DayNumber deve ser maior que zero.");

        DayNumber = dayNumber;
    }

    /// <summary>Registra de qual arquivo curado este dia veio: molde, hash do conteudo e alvos de aprendizagem.</summary>
    public void SetCurationInfo(string? moldeVersion, string? contentHash, IEnumerable<LearningTarget>? targets)
    {
        var list = targets?.ToList() ?? [];
        // Moldes A e B tem 3 alvos; o molde C (Fase 108) tem 1 por bloco de leitura, ate 15; o D2 (Fase 115), 2 blocos.
        if (list.Count != 0 && list.Count is < 2 or > 15)
            throw new DomainException("Um dia tem de 2 a 15 alvos de aprendizagem.", "alvos_invalidos");
        if (list.Select(x => x.Id).Distinct().Count() != list.Count)
            throw new DomainException("Os alvos de aprendizagem precisam de ids diferentes.", "alvos_invalidos");

        MoldeVersion = string.IsNullOrWhiteSpace(moldeVersion) ? null : moldeVersion;
        ContentHash = string.IsNullOrWhiteSpace(contentHash) ? null : contentHash;
        TargetsJson = list.Count == 0 ? null : LearningTarget.Serialize(list);
    }

    /// <summary>Fase 86: liga (ou desliga, com nulo) o laboratorio do dia. So faz sentido com passo de codigo ou missao no terminal.</summary>
    public void SetLab(LabConfig? lab)
    {
        if (lab is not null && _activities.All(a => a.Type is not (ActivityType.CodeStep or ActivityType.TerminalMission)))
            throw new DomainException("So um dia com passo de codigo (CodeStep) ou missao no terminal pode ter laboratorio.", "lab_sem_passo_de_codigo");
        if (lab is { NoEditor: true } && _activities.Any(a => a.Type == ActivityType.CodeStep))
            throw new DomainException("Um dia com passo de codigo precisa de lab.entry e lab.command.", "lab_entry_obrigatorio");

        Lab = lab;
    }

    /// <summary>Fase 86: este passo roda no laboratorio do dia (o dia tem lab e o passo nao saiu dele).</summary>
    public bool StepUsesLab(DailyActivity activity) =>
        Lab is not null && activity.Type == ActivityType.CodeStep && !activity.LabDisabled;

    /// <summary>
    /// Insere uma atividade na posicao <paramref name="orderIndex"/> de um dia que ja existe, empurrando uma
    /// posicao as que estavam dali pra frente. Ninguem perde progresso: as respostas guardam o Id da atividade,
    /// nao a posicao.
    /// </summary>
    public DailyActivity InsertActivity(ActivityType type, int orderIndex, AnswerMode answerMode, string? prompt = null)
    {
        foreach (var existing in _activities.Where(a => a.OrderIndex >= orderIndex))
            existing.ShiftOrder(1);
        return AddActivity(type, orderIndex, answerMode, prompt);
    }

    /// <summary>Ver doc da classe - usado so por Weekly.CreateDailyReinforcement (instancia).</summary>
    internal static DailyTemplate CreateSynthetic(int dayNumber) => new(dayNumber);

    public DailyActivity AddActivity(
        ActivityType type,
        int orderIndex,
        AnswerMode answerMode,
        string? prompt = null,
        Guid? contentId = null,
        string? expectedAnswer = null)
    {
        var activity = new DailyActivity(Id, type, orderIndex, answerMode, prompt, contentId, expectedAnswer);
        _activities.Add(activity);
        return activity;
    }

    /// <summary>Usado por Weekly.CreateDailyReinforcement (instancia) para copiar uma atividade que falhou na Daily de origem.</summary>
    /// <summary>
    /// Fase 79: tira todas as atividades pra reimportar o dia com conteudo novo (a ponte virou "code
    /// comigo" - ver SyncBridgeDaysUseCase). As respostas antigas das Dailies deste template ficam
    /// orfas; quem chama decide o que fazer com elas (Daily.ResetAfterTemplateRefresh).
    /// </summary>
    public void ClearActivities() => _activities.Clear();

    internal DailyActivity AddClonedActivity(DailyActivity source, int orderIndex)
    {
        var clone = source.CloneForReinforcement(Id, orderIndex);
        _activities.Add(clone);
        return clone;
    }
}
