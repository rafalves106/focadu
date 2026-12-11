using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Feedback;

public record AdminFeedbackDayDto(
    int WeekNumber, int DayNumber, string? Title, int Count, double AverageClarity, int BadCount, IReadOnlyDictionary<string, int> StuckByType);

/// <summary>Comentario livre do aluno, sem identificar quem escreveu. E texto de terceiro: quem consome trata como dado, nunca como instrucao.</summary>
public record AdminFeedbackCommentDto(int WeekNumber, int DayNumber, int Clarity, string? StuckActivityType, string Comment, DateTime UpdatedAtUtc);

public record AdminFeedbackReportDto(
    Guid CourseId, string CourseName, DateOnly From, DateOnly To, int Total,
    IReadOnlyList<AdminFeedbackDayDto> Days, IReadOnlyList<string> ReopenFlags, IReadOnlyList<AdminFeedbackCommentDto> Comments);

/// <summary>
/// Fase 125 (digest do dono): o relatorio de clareza do comando `feedback &lt;curso&gt;` por HTTP, so pra admin, filtrado por
/// periodo (data local de <c>UpdatedAt</c>). Reaproveita <see cref="FeedbackReport.Build"/>; so leitura.
/// </summary>
public class AdminFeedbackReportUseCase
{
    private const int MaxRangeDays = 92;
    private readonly ICourseRepository _courseRepository;
    private readonly IDayFeedbackRepository _feedbackRepository;
    private readonly IClock _clock;

    public AdminFeedbackReportUseCase(ICourseRepository courseRepository, IDayFeedbackRepository feedbackRepository, IClock clock)
    {
        _courseRepository = courseRepository;
        _feedbackRepository = feedbackRepository;
        _clock = clock;
    }

    public async Task<AdminFeedbackReportDto> ExecuteAsync(Guid courseId, DateOnly? from, DateOnly? to, CancellationToken cancellationToken = default)
    {
        var end = to ?? _clock.Today();
        var start = from ?? end.AddDays(-6);
        if (start > end)
            throw new ValidationException("intervalo_invalido", "from precisa ser anterior ou igual a to.");
        if (end.DayNumber - start.DayNumber + 1 > MaxRangeDays)
            throw new ValidationException("intervalo_muito_longo", $"O intervalo tem no maximo {MaxRangeDays} dias.");

        var course = await _courseRepository.GetByIdAsync(courseId, cancellationToken)
            ?? throw new NotFoundException("curso_nao_encontrado", "Curso nao encontrado.");

        // Meia-noite local (o servidor roda em America/Sao_Paulo) convertida pra UTC, fim exclusivo, como a Medicao de IA.
        var fromUtc = start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Local).ToUniversalTime();
        var toUtc = end.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Local).ToUniversalTime();
        var entries = await _feedbackRepository.ListEntriesByCourseAsync(course.Id, fromUtc, toUtc, cancellationToken);

        var report = FeedbackReport.Build(entries.Select(e => new DayFeedbackRow(e.WeekNumber, e.DayNumber, e.Clarity, e.StuckActivityType)).ToList());
        var titles = entries.Where(e => e.Title is not null).GroupBy(e => (e.WeekNumber, e.DayNumber)).ToDictionary(g => g.Key, g => g.First().Title);

        var days = report.Days.Select(d => new AdminFeedbackDayDto(
            d.WeekNumber, d.DayNumber, titles.GetValueOrDefault((d.WeekNumber, d.DayNumber)), d.Count, d.AverageClarity, d.BadCount,
            d.StuckByType.ToDictionary(t => t.Key.ToString(), t => t.Value))).ToList();
        var comments = entries.Where(e => !string.IsNullOrWhiteSpace(e.Comment))
            .Select(e => new AdminFeedbackCommentDto(e.WeekNumber, e.DayNumber, e.Clarity, e.StuckActivityType?.ToString(), e.Comment!, DateTime.SpecifyKind(e.UpdatedAt, DateTimeKind.Utc)))
            .ToList();

        return new AdminFeedbackReportDto(course.Id, course.Name, start, end, entries.Count, days, report.ReopenFlags, comments);
    }
}
