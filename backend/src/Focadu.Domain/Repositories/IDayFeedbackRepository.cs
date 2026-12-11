using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;

namespace Focadu.Domain.Repositories;

public interface IDayFeedbackRepository
{
    Task<DayFeedback?> GetByUserAndDailyAsync(Guid userId, Guid dailyId, CancellationToken cancellationToken = default);

    Task AddAsync(DayFeedback feedback, CancellationToken cancellationToken = default);

    /// <summary>Todos os feedbacks de um curso, ja com a semana e o dia do template (para o relatorio de clareza).</summary>
    Task<IReadOnlyList<DayFeedbackRow>> ListByCourseAsync(Guid courseId, CancellationToken cancellationToken = default);

    /// <summary>Feedbacks do curso com <c>UpdatedAt</c> em [fromUtc, toUtc), com o texto livre e sem identificar o aluno (digest do dono, Fase 125).</summary>
    Task<IReadOnlyList<DayFeedbackEntry>> ListEntriesByCourseAsync(Guid courseId, DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken = default);
}

public record DayFeedbackEntry(int WeekNumber, int DayNumber, string? Title, int Clarity, ActivityType? StuckActivityType, string? Comment, DateTime UpdatedAt);

public record DayFeedbackRow(int WeekNumber, int DayNumber, int Clarity, ActivityType? StuckActivityType);
