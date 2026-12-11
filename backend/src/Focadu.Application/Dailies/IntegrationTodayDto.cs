using Focadu.Domain.Enums;

namespace Focadu.Application.Dailies;

/// <summary>
/// Fase 121: o `today` que o agente externo (Muse) enxerga. E uma projecao SO de planejamento do <see cref="DailyStateDto"/>:
/// qual dia (numero, titulo e alvos de aprendizagem - Fase 122), em que estado, se e reforco e o que ha pra fazer (tipo, ordem, status e alvo de cada atividade). Nao leva
/// enunciado, opcoes, dicas, missoes de terminal (a regex de conferencia `Check` entrega o comando certo), codigo de
/// passo, solucao nem respostas do aluno: o agente lembra e organiza, nunca resolve. Lista branca de proposito - campo
/// novo no DailyStateDto nao vaza pra ca sem alguem incluir aqui.
/// </summary>
public record IntegrationTodayDto(
    Guid Id,
    int DayNumber,
    int? WeekNumber,
    bool IsLesson,
    SessionInfoDto? Session,
    string? Title,
    IReadOnlyList<DailyTargetDto> Targets,
    DateOnly Date,
    DailyStatus Status,
    bool IsReinforcement,
    DailyAccessMode AccessMode,
    Guid? PendingReinforcementDailyId,
    IReadOnlyCollection<IntegrationActivityDto> Activities)
{
    public static IntegrationTodayDto From(DailyStateDto daily) => new(
        daily.Id, daily.DayNumber, daily.WeekNumber, daily.IsLesson, daily.Session, daily.Title, daily.Targets ?? [], daily.Date, daily.Status, daily.IsReinforcement, daily.AccessMode,
        daily.PendingReinforcementDailyId,
        daily.Activities.OrderBy(a => a.OrderIndex).Select(a => new IntegrationActivityDto(a.Type, a.OrderIndex, a.Status, a.Target)).ToList());
}

public record IntegrationActivityDto(ActivityType Type, int OrderIndex, ActivityStatus Status, string? Target);
