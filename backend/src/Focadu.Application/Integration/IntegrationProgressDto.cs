using Focadu.Application.Dailies;
using Focadu.Domain.Courses;
using Focadu.Domain.Enums;

namespace Focadu.Application.Integration;

/// <summary>
/// Fase 124: progresso de UM curso do aluno para o digest do agente externo. Lista branca, so planejamento e resultado:
/// nada de conteudo curado, enunciado, atividade, resposta, repositorio ou entrega do projeto. Alvos so de dia em andamento
/// ou concluido (nunca de dia travado ou so disponivel); nota so de dia concluido.
/// </summary>
public record IntegrationProgressDto(
    Guid CourseId, string CourseName, StudyFormat StudyFormat, int SessionsPerDay,
    DateOnly From, DateOnly To,
    IReadOnlyList<ProgressWeekDto> Weeks);

public record ProgressWeekDto(
    int WeekNumber, string Title, bool IsCurrent, ProgressProjectDto? Project, IReadOnlyList<ProgressDailyDto> Dailies);

/// <summary>So o andamento do projeto. <c>Score</c> so quando avaliado; sem repositorio, entrega nem feedback.</summary>
public record ProgressProjectDto(WeeklyProjectStatus Status, DateTime? EvaluatedAtUtc, int? Score);

/// <param name="Targets">Vazio em dia travado ou so disponivel.</param>
/// <param name="Score">Nota do dia (0-100), so de dia concluido e que nao seja reforco.</param>
public record ProgressDailyDto(
    Guid DailyId, int DayNumber, string? Title, bool IsReinforcement, DailyStatus Status, DateOnly Date,
    DateTime? CompletedAtUtc, double? Score, int PenaltyPoints, int TotalActivities, int CompletedActivities,
    IReadOnlyList<DailyTargetDto> Targets);
