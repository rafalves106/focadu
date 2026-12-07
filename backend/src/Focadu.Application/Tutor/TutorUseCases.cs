using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Domain.Courses;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Tutor;

/// <summary>Fase 119: o que o front precisa pra montar a tela do tutor de um curso (nome, idioma, voz, cor, saudacao). A persona (instrucao do prompt) nao sai da Api.</summary>
public record TutorProfileDto(Guid CourseId, string CourseName, string Name, string Language, string VoiceLanguage, string? AccentColor, string? Greeting);

/// <summary>Resolve curso + perfil + matricula, igual pra ler o perfil e pra conversar (um lugar so pra regra de acesso).</summary>
internal static class TutorAccess
{
    public static async Task<(Course Course, TutorProfile Profile)> ResolveAsync(
        ICourseRepository courses, IEnrollmentRepository enrollments, Guid userId, Guid courseId, CancellationToken cancellationToken)
    {
        var course = await courses.GetByIdAsync(courseId, cancellationToken)
            ?? throw new NotFoundException("curso_nao_encontrado", "Curso nao encontrado.");

        // Mesma regra de GetCourseDetailUseCase: so o aluno matriculado fala com o tutor do curso.
        _ = await enrollments.GetByUserAndCourseAsync(userId, courseId, cancellationToken)
            ?? throw new NotFoundException("matricula_nao_encontrada", "Usuario nao esta matriculado neste curso.");

        var profile = course.Tutor
            ?? throw new NotFoundException("tutor_indisponivel", "Este curso ainda nao tem tutor.");
        return (course, profile);
    }
}

public class GetTutorProfileUseCase
{
    private readonly ICourseRepository _courseRepository;
    private readonly IEnrollmentRepository _enrollmentRepository;

    public GetTutorProfileUseCase(ICourseRepository courseRepository, IEnrollmentRepository enrollmentRepository)
    {
        _courseRepository = courseRepository;
        _enrollmentRepository = enrollmentRepository;
    }

    public async Task<TutorProfileDto> ExecuteAsync(Guid userId, Guid courseId, CancellationToken cancellationToken = default)
    {
        var (course, profile) = await TutorAccess.ResolveAsync(_courseRepository, _enrollmentRepository, userId, courseId, cancellationToken);
        return new TutorProfileDto(
            course.Id, course.Name, profile.Name, profile.Language, profile.VoiceLanguage ?? profile.Language, profile.AccentColor, profile.Greeting);
    }
}

/// <summary>
/// Fase 119: um turno de conversa com o tutor. Sem historico no banco (decisao do dono, 07/12/2026): o front manda o
/// transcript local e este caso de uso clampa pro mesmo teto do Suporte Rapido. Passa pelo orcamento e pela medicao de IA
/// (Fase 94) como toda chamada ao Groq.
/// </summary>
public class ChatWithTutorUseCase
{
    // Fala, nao redacao: um turno falado raramente passa disso, e o teto protege o prompt e o orcamento do Groq.
    internal const int MaxMessageLength = 600;
    // O contexto e o texto da leitura em curso (pode ser longo); o Suporte Rapido corta em 6000, aqui cabe uma leitura inteira.
    internal const int MaxContextLength = 12000;

    private readonly ICourseRepository _courseRepository;
    private readonly IEnrollmentRepository _enrollmentRepository;
    private readonly ITutorService _tutorService;
    private readonly IAiUsageContext _aiUsage;

    public ChatWithTutorUseCase(
        ICourseRepository courseRepository, IEnrollmentRepository enrollmentRepository, ITutorService tutorService, IAiUsageContext aiUsage)
    {
        _courseRepository = courseRepository;
        _enrollmentRepository = enrollmentRepository;
        _tutorService = tutorService;
        _aiUsage = aiUsage;
    }

    public async Task<string> ExecuteAsync(
        Guid userId, Guid courseId, string message, string? context, IReadOnlyList<StudyAssistantChatTurn>? history,
        CancellationToken cancellationToken = default)
    {
        var trimmed = (message ?? string.Empty).Trim();
        if (trimmed.Length == 0)
            throw new ValidationException("mensagem_obrigatoria", "Fale ou escreva algo antes de enviar.");
        if (trimmed.Length > MaxMessageLength)
            throw new ValidationException("mensagem_muito_longa", $"A mensagem pode ter no maximo {MaxMessageLength} caracteres.");

        var (course, profile) = await TutorAccess.ResolveAsync(_courseRepository, _enrollmentRepository, userId, courseId, cancellationToken);

        var request = new TutorRequest(
            course.Name, profile, trimmed, Assistant.AskStudyAssistantUseCase.ClampHistory(history),
            Assistant.AskStudyAssistantUseCase.Truncate(context, MaxContextLength));

        await _aiUsage.EnsureBudgetAsync(userId, cancellationToken);
        using var aiUsage = _aiUsage.Begin(userId);
        return await _tutorService.ReplyAsync(request, cancellationToken);
    }
}

/// <summary>
/// Fase 119: a pergunta falada do aluno ao tutor virando texto (mesmo Whisper do Resumo Falado e das Salas). Devolve so o
/// texto: o front mostra, deixa o aluno conferir e so entao manda pro chat. Passa pelo mesmo acesso, orcamento e medicao.
/// </summary>
public class TranscribeTutorAudioUseCase
{
    private readonly ICourseRepository _courseRepository;
    private readonly IEnrollmentRepository _enrollmentRepository;
    private readonly IAudioTranscriptionService _transcription;
    private readonly IAiUsageContext _aiUsage;

    public TranscribeTutorAudioUseCase(
        ICourseRepository courseRepository, IEnrollmentRepository enrollmentRepository, IAudioTranscriptionService transcription, IAiUsageContext aiUsage)
    {
        _courseRepository = courseRepository;
        _enrollmentRepository = enrollmentRepository;
        _transcription = transcription;
        _aiUsage = aiUsage;
    }

    public async Task<string> ExecuteAsync(Guid userId, Guid courseId, Stream audio, long audioLength, CancellationToken cancellationToken = default)
    {
        if (audioLength <= 0)
            throw new ValidationException("audio_obrigatorio", "O arquivo de audio e obrigatorio.");
        if (audioLength > Dailies.SubmitVoiceSummaryResponseUseCase.MaxAudioSizeBytes)
            throw new ValidationException("audio_muito_grande", "O arquivo de audio excede o tamanho maximo permitido.");

        _ = await TutorAccess.ResolveAsync(_courseRepository, _enrollmentRepository, userId, courseId, cancellationToken);

        await _aiUsage.EnsureBudgetAsync(userId, cancellationToken);
        using var aiUsage = _aiUsage.Begin(userId);
        var spoken = await _transcription.TranscribeAsync(audio, cancellationToken);

        // Pergunta curta de proposito: o teto de duracao e o mesmo das outras vozes, mas a fala daqui raramente chega nele.
        if (spoken.DurationSeconds > Shared.AiLimits.MaxAudioSeconds)
            throw new ValidationException("audio_muito_longo", $"O áudio tem mais de {(int)(Shared.AiLimits.MaxAudioSeconds / 60)} minutos. Grave de novo, mais curto.");

        var text = spoken.Text?.Trim();
        if (string.IsNullOrEmpty(text))
            throw new ValidationException("fala_nao_entendida", "Não consegui entender o áudio. Tente de novo, mais perto do microfone.");
        return text.Length <= ChatWithTutorUseCase.MaxMessageLength ? text : text[..ChatWithTutorUseCase.MaxMessageLength];
    }
}
