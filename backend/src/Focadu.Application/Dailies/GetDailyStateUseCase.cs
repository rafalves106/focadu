using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Dailies;

/// <summary>
/// Caso de uso: estado de uma Daily especifica (suporta "/start?course=&amp;weekly=&amp;daily=").
/// Usa Weekly.EvaluateDailyAccess internamente - se a Daily for a ativa de hoje (Start/Resume) ou
/// estiver sendo repetida (Replay), o cliente recebe o estado completo (tela de estudo imersiva);
/// se for uma Daily de dia anterior (ReadOnly), o mesmo shape sai preenchido do mesmo jeito, mas
/// o AccessMode = ReadOnly sinaliza para o frontend renderizar como resumo/gabarito, sem permitir
/// nova submissao. Fase 13: userId (do JWT) filtra a busca pela Enrollment do dono - dailyId de
/// outro usuario vira 404, nunca vaza dado de progresso de ninguem.
/// </summary>
public class GetDailyStateUseCase
{
    private readonly IWeeklyRepository _weeklyRepository;
    private readonly IClock _clock;
    private readonly StudyContextResolver _study;

    public GetDailyStateUseCase(IWeeklyRepository weeklyRepository, IClock clock, StudyContextResolver study)
    {
        _weeklyRepository = weeklyRepository;
        _clock = clock;
        _study = study;
    }

    public async Task<DailyStateDto> ExecuteAsync(Guid userId, Guid dailyId, CancellationToken cancellationToken = default)
    {
        var weekly = await _weeklyRepository.GetByDailyIdAsync(dailyId, userId, cancellationToken)
            ?? throw new NotFoundException("daily_nao_encontrada", "Daily nao encontrada.");

        var allWeeklies = await _weeklyRepository.GetByEnrollmentIdAsync(weekly.EnrollmentId, cancellationToken);
        var daily = weekly.Dailies.First(d => d.Id == dailyId);
        var today = _clock.Today();
        var study = await _study.ResolveAsync(userId, allWeeklies, daily, cancellationToken);
        var accessMode = weekly.EvaluateDailyAccess(
            dailyId, today, DailySequencing.IsNext(allWeeklies, dailyId),
            DailySequencing.DailiesOfOtherWeeklies(allWeeklies, weekly), study);

        return DailyStateMapper.ToDto(daily, accessMode) with
        {
            Session = SessionStudy.ToInfo(study, allWeeklies, today),
            IsLesson = study.Format == Focadu.Domain.Courses.StudyFormat.Lessons,
            RoomStage = await _study.RoomStageAsync(userId, weekly, daily, cancellationToken),
        };
    }
}
