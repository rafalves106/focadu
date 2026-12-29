using Focadu.Application.Dailies;
using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Repositories;
using Focadu.Domain.Weeklies;

namespace Focadu.Application.Integration;

/// <summary>
/// Fase 124: leitura do progresso de um curso do dono num intervalo de datas locais (o digest semanal do agente). Reaproveita
/// o grafo Enrollment -> Weekly -> Daily e <see cref="DailyHeading"/>; nao grava nada nem chama IA. A semana do digest e a de
/// calendario (segunda a domingo, America/Sao_Paulo): quem chama passa <c>from</c> e <c>to</c>.
/// </summary>
public class GetProgressUseCase
{
    public const int MaxRangeDays = 62;

    private readonly IEnrollmentRepository _enrollmentRepository;
    private readonly IWeeklyRepository _weeklyRepository;
    private readonly ICourseRepository _courseRepository;
    private readonly IClock _clock;

    public GetProgressUseCase(
        IEnrollmentRepository enrollmentRepository, IWeeklyRepository weeklyRepository, ICourseRepository courseRepository, IClock clock)
    {
        _enrollmentRepository = enrollmentRepository;
        _weeklyRepository = weeklyRepository;
        _courseRepository = courseRepository;
        _clock = clock;
    }

    public async Task<IntegrationProgressDto> ExecuteAsync(Guid userId, Guid courseId, DateOnly? from, DateOnly? to, CancellationToken cancellationToken = default)
    {
        var today = _clock.Today();
        var end = to ?? today;
        var start = from ?? end.AddDays(-6);
        if (start > end)
            throw new ValidationException("intervalo_invalido", "from precisa ser anterior ou igual a to.");
        if (end.DayNumber - start.DayNumber + 1 > MaxRangeDays)
            throw new ValidationException("intervalo_muito_longo", $"O intervalo tem no maximo {MaxRangeDays} dias.");

        var enrollment = await _enrollmentRepository.GetByUserAndCourseAsync(userId, courseId, cancellationToken)
            ?? throw new NotFoundException("matricula_nao_encontrada", "Usuario nao esta matriculado neste curso.");
        var course = await _courseRepository.GetByIdAsync(courseId, cancellationToken)
            ?? throw new NotFoundException("curso_nao_encontrado", "Curso nao encontrado.");

        var weeklies = (await _weeklyRepository.GetByEnrollmentIdAsync(enrollment.Id, cancellationToken)).OrderBy(w => w.Number).ToList();
        return new IntegrationProgressDto(course.Id, course.Name, course.StudyFormat, course.SessionsPerDay, start, end, BuildWeeks(weeklies, start, end));
    }

    /// <summary>Semana corrente = a da proxima Daily por progresso (<see cref="DailySequencing.FindNext"/>); curso todo concluido: a ultima.</summary>
    internal static Weekly? CurrentWeek(IReadOnlyList<Weekly> weeklies)
    {
        var next = DailySequencing.FindNext(weeklies);
        return next is null ? weeklies.LastOrDefault() : weeklies.FirstOrDefault(w => w.Dailies.Any(d => d.Id == next.Id));
    }

    /// <summary>So entram semanas com Daily concluida em [from, to] (datas locais) ou a semana corrente.</summary>
    internal static List<ProgressWeekDto> BuildWeeks(IReadOnlyList<Weekly> weeklies, DateOnly from, DateOnly to)
    {
        var current = CurrentWeek(weeklies);
        var result = new List<ProgressWeekDto>();
        foreach (var weekly in weeklies)
        {
            var hasCompletionInRange = weekly.Dailies.Any(d => d.CompletedAt is { } c && InRange(c, from, to));
            var isCurrent = current?.Id == weekly.Id;
            if (!hasCompletionInRange && !isCurrent) continue;

            var dailies = weekly.Dailies.OrderBy(d => d.DayNumber).Select(d => ToDaily(weekly, d)).ToList();
            var project = weekly.Project is null
                ? null
                : new ProgressProjectDto(
                    weekly.Project.Status,
                    weekly.Project.Status == WeeklyProjectStatus.Evaluated ? weekly.Project.EvaluatedAt : null,
                    weekly.Project.Status == WeeklyProjectStatus.Evaluated ? weekly.Project.Score : null);
            result.Add(new ProgressWeekDto(weekly.Number, weekly.Title, isCurrent, project, dailies));
        }
        return result;
    }

    internal static ProgressDailyDto ToDaily(Weekly weekly, Daily daily)
    {
        var completed = daily.Status == DailyStatus.Completed;
        var (resolvedTitle, targets) = DailyHeading.Resolve(weekly, daily);
        // Mesma regra do mapa da trilha: a ponte antes da escolha da linguagem aponta pra variante padrao, cujo titulo seria o da linguagem errada.
        var title = daily.RequiresProjectLanguage && weekly.Project?.Language is null ? "Ponte pro projeto" : resolvedTitle;
        // Alvo so de dia em andamento ou concluido; titulo segue o que o app mostra no mapa.
        var showTargets = daily.Status is DailyStatus.InProgress or DailyStatus.Completed;
        return new ProgressDailyDto(
            daily.Id, daily.DayNumber, title, daily.IsReinforcement, daily.Status, daily.Date,
            completed ? daily.CompletedAt : null, completed ? daily.CalculateScore() : null, daily.PenaltyPoints,
            daily.ProgressActivities.Count, daily.Activities.Count(a => daily.Responses.Any(r => r.ActivityId == a.Id)),
            showTargets ? targets : []);
    }

    private static bool InRange(DateTime completedAtUtc, DateOnly from, DateOnly to)
    {
        var local = DateOnly.FromDateTime(completedAtUtc.ToLocalTime());
        return local >= from && local <= to;
    }
}
