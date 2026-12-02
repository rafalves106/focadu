using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Application.Shared;
using Focadu.Domain.Activities;
using Focadu.Domain.Content;
using Focadu.Domain.Dailies;
using Focadu.Domain.Weeklies;
using Focadu.Domain.Enums;
using Focadu.Domain.Exceptions;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Dailies;

/// <summary>
/// Caso de uso: usuario submete um resumo falado (VoiceSummary) em audio. Fluxo: transcreve
/// (IAudioTranscriptionService) -> avalia contra o CuratedContent de referencia
/// (IContentEvaluationService) -> Score/Passed vem inteiramente da avaliacao (nunca do cliente -
/// mesma garantia ja estabelecida pros outros 4 tipos desde a Fase 4) -> grava a resposta e checa
/// reforco, via ActivityResponseRecorder (compartilhado com SubmitActivityResponseUseCase).
///
/// Fase 27: busca `Interests`/`AdditionalProfileNotes` do usuario (mesmo dado que a Entrevista de
/// Perfil da Fase 13b ja captura) e repassa no `ContentEvaluationRequest` - GroqContentEvaluation
/// Service usa isso so no FEEDBACK, nunca no Score. Usuario sem perfil preenchido (Interests vazio
/// e AdditionalProfileNotes null) nao muda nada - PersonalizationPromptBuilder retorna null e o
/// prompt fica identico ao de antes desta fase.
///
/// Fase 39: `transcript` (bruto, saido do Whisper) continua sendo o que vai pro ExpectedAnswer/
/// UserAnswer da avaliacao e o que fica em ActivityResponse.Transcript. `evaluation.CorrectedTranscript`
/// (a mesma resposta da IA, ja com erros de reconhecimento de fala corrigidos por ela antes de
/// avaliar) vai pro campo novo ActivityResponse.CorrectedTranscript - guardado ao lado do bruto pra
/// auditoria, nunca sobrescrevendo Transcript.
/// </summary>
public class SubmitVoiceSummaryResponseUseCase
{
    private readonly IAiUsageContext _aiUsage;
    /// <summary>
    /// ponytail: teto arbitrario mas calibrado - ~10min de audio gravado pelo navegador (webm/
    /// opus) fica bem abaixo disso na pratica, e e tambem o limite de upload da Groq pro endpoint
    /// de transcricao. Upgrade se o formato de gravacao do frontend mudar pra algo bem menos
    /// eficiente.
    /// </summary>
    public const long MaxAudioSizeBytes = 25 * 1024 * 1024;

    private readonly IWeeklyRepository _weeklyRepository;
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IAudioTranscriptionService _transcriptionService;
    private readonly IContentEvaluationService _evaluationService;
    private readonly IWeeklyTemplateRepository _weeklyTemplateRepository;
    private readonly PersonalizationOptions _personalization;

    public SubmitVoiceSummaryResponseUseCase(
        IWeeklyRepository weeklyRepository,
        IUserRepository userRepository,
        IUnitOfWork unitOfWork,
        IClock clock,
        IAudioTranscriptionService transcriptionService,
        IContentEvaluationService evaluationService,
        IWeeklyTemplateRepository weeklyTemplateRepository,
        PersonalizationOptions personalization,
        IAiUsageContext aiUsage)
    {
        _aiUsage = aiUsage;
        _personalization = personalization;
        _weeklyTemplateRepository = weeklyTemplateRepository;
        _weeklyRepository = weeklyRepository;
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
        _clock = clock;
        _transcriptionService = transcriptionService;
        _evaluationService = evaluationService;
    }

    /// <summary>Teto da resposta digitada (alternativa ao audio). ~16 min falados cabem bem abaixo disso.</summary>
    public const int MaxTypedChars = 8000;

    public async Task<SubmitActivityResponseResult> ExecuteAsync(
        Guid userId, Guid dailyId, Guid activityId, Stream audioStream, long audioLength, CancellationToken cancellationToken = default)
    {
        if (audioLength <= 0)
            throw new ValidationException("audio_obrigatorio", "O arquivo de audio e obrigatorio.");
        if (audioLength > MaxAudioSizeBytes)
        {
            throw new ValidationException(
                "audio_muito_grande",
                $"O arquivo de audio excede o tamanho maximo permitido ({MaxAudioSizeBytes / (1024 * 1024)}MB).");
        }

        return await RunAsync(userId, dailyId, activityId, async () =>
        {
            var spoken = await _transcriptionService.TranscribeAsync(audioStream, cancellationToken);
            if (spoken.DurationSeconds > AiLimits.MaxAudioSeconds)
            {
                throw new ValidationException(
                    "audio_muito_longo",
                    $"O áudio tem mais de {(int)(AiLimits.MaxAudioSeconds / 60)} minutos. Grave de novo, mais curto.");
            }
            return spoken.Text;
        }, typed: false, cancellationToken);
    }

    /// <summary>
    /// Mesma atividade, resposta digitada em vez de gravada: pula a transcricao e segue o mesmo fluxo
    /// (avaliacao pela IA, Score do servidor, tentativas, orcamento, peso 2x do VoiceSummary).
    /// </summary>
    public async Task<SubmitActivityResponseResult> ExecuteTextAsync(
        Guid userId, Guid dailyId, Guid activityId, string? text, CancellationToken cancellationToken = default)
    {
        var typed = text?.Trim();
        if (string.IsNullOrEmpty(typed))
            throw new ValidationException("texto_obrigatorio", "Escreva sua resposta antes de enviar.");
        if (typed.Length > MaxTypedChars)
            throw new ValidationException("texto_muito_longo", $"A resposta passa de {MaxTypedChars} caracteres. Escreva de forma mais curta.");

        return await RunAsync(userId, dailyId, activityId, () => Task.FromResult(typed), typed: true, cancellationToken);
    }

    private async Task<SubmitActivityResponseResult> RunAsync(
        Guid userId, Guid dailyId, Guid activityId, Func<Task<string>> obtainAnswerText, bool typed, CancellationToken cancellationToken)
    {
        var weekly = await _weeklyRepository.GetByDailyIdAsync(dailyId, userId, cancellationToken)
            ?? throw new NotFoundException("daily_nao_encontrada", "Daily nao encontrada.");

        var daily = weekly.Dailies.First(d => d.Id == dailyId);
        var activity = daily.Activities.FirstOrDefault(a => a.Id == activityId)
            ?? throw new DomainException("Atividade não encontrada nesta Daily.", "atividade_nao_encontrada");

        if (activity.Type != ActivityType.VoiceSummary)
        {
            throw new ValidationException(
                "tipo_atividade_invalido", "Este endpoint so aceita atividades do tipo VoiceSummary.");
        }

        // Garantido pelo dominio na criacao (DailyActivity exige ContentId pra VoiceSummary), mas
        // o texto de referencia em si (BodyText) e responsabilidade da curadoria de conteudo - e
        // so existe pra Reading (Video nunca tem BodyText, so ExternalUrl - estrutural no schema
        // de curadoria, ver CURADORIA.md, nao um dado faltando por engano). Quando falta, cai pro
        // Prompt da propria atividade: os prompts de VoiceSummary sobre video ja descrevem com
        // detalhe o que se espera na resposta (ver dia-1.json), suficiente pra servir de
        // referencia - sem isso, todo VoiceSummary sobre video quebraria sempre.
        var referenceContent = weekly.Template.CuratedContents.FirstOrDefault(c => c.Id == activity.ContentId);

        // Molde v1 (conversa por voz): a pergunta traz a resposta correta curada. A IA mede o conteudo contra ela e
        // devolve so os pontos a melhorar; a resposta correta mostrada ao aluno e a da curadoria, nunca a da IA.
        var debrief = !string.IsNullOrWhiteSpace(activity.ReferenceAnswer);
        var referenceText = debrief ? activity.ReferenceAnswer : referenceContent?.BodyText ?? activity.Prompt;
        if (string.IsNullOrWhiteSpace(referenceText))
        {
            throw new DomainException(
                "Esta atividade VoiceSummary nao tem BodyText nem Prompt suficiente para servir de referencia de avaliacao.",
                "conteudo_referencia_ausente");
        }

        // TranscribeAsync nunca devolve vazio - a implementacao Groq ja lanca "transcricao_vazia"
        // (com retry, ver GroqAudioTranscriptionService/HttpRetry) antes de retornar.
        // Fase 94: Medicao de IA anota aluno e dia/semana desta chamada.
        // Fase 101: tentativas do dia, orcamento diario e duracao do audio (esta, depois da transcricao e antes da avaliacao cara).
        AiLimits.EnsureAttemptsLeft(daily.Responses, activityId, _clock.Today());
        await _aiUsage.EnsureBudgetAsync(userId, cancellationToken);
        using var aiUsage = _aiUsage.Begin(userId, dailyId);
        var transcript = await obtainAnswerText();

        // ContextText (a pergunta) so agrega informacao quando a referencia principal e outra
        // coisa (o BodyText da leitura) - se ja caiu no fallback do Prompt como referencia,
        // repeti-lo tambem aqui seria redundante.
        var contextText = debrief || referenceContent?.BodyText is not null ? activity.Prompt : null;

        // Fase 27: perfil e so pra enriquecer o FEEDBACK (ver doc da classe) - usuario nao
        // encontrado (nunca deveria acontecer, JWT ja garante usuario existente) so significa
        // "sem personalizacao", nao falha a submissao.
        // Fase 79: na ponte o feedback nao usa analogia de interesse (Fase 82: inclui a ponte sem Projeto Semanal).
        var user = daily.Template.IsBridge || !_personalization.AnalogiesEnabled ? null : await _userRepository.GetByIdAsync(userId, cancellationToken);
        var courseName = await _weeklyTemplateRepository.GetCourseNameAsync(weekly.Template.Id, cancellationToken);
        var evaluation = await _evaluationService.EvaluateAsync(
            new ContentEvaluationRequest(
                referenceText!, transcript, contextText, user?.Interests, user?.AdditionalProfileNotes, courseName,
                Debrief: debrief, VocabularyText: debrief ? VocabularyFor(weekly, daily, activity, referenceContent) : null, Typed: typed),
            cancellationToken);

        return await ActivityResponseRecorder.RecordAsync(
            weekly, daily, activityId, evaluation.Score, transcript, evaluation.CorrectedTranscript,
            justification: null, evaluation.Feedback, _clock, _unitOfWork, cancellationToken,
            correctAnswer: debrief ? activity.ReferenceAnswer : null,
            improvementPoints: debrief ? evaluation.ImprovementPoints ?? evaluation.Feedback : null);
    }

    /// <summary>
    /// Vocabulario pra corrigir a transcricao: o texto do bloco da pergunta. Na pergunta final (dia inteiro), os textos de
    /// todas as leituras do dia - so o bloco apontado deixava de fora os termos dos outros blocos.
    /// </summary>
    internal static string? VocabularyFor(Weekly weekly, Daily daily, DailyActivity activity, CuratedContent? referenceContent)
    {
        if (!activity.IsFinalQuestion) return referenceContent?.BodyText;
        var readingIds = daily.Template.Activities
            .Where(a => a.Type == ActivityType.Reading && a.ContentId is not null)
            .OrderBy(a => a.OrderIndex)
            .Select(a => a.ContentId!.Value)
            .ToList();
        var texts = readingIds
            .Select(id => weekly.Template.CuratedContents.FirstOrDefault(c => c.Id == id)?.BodyText)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .ToList();
        return texts.Count > 0 ? string.Join("\n\n", texts) : referenceContent?.BodyText;
    }
}
