using Focadu.Application.Dailies;
using Focadu.Application.Exceptions;
using Focadu.Application.Shared;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Weeklies;

/// <summary>Caso de uso: detalhe de uma semana especifica (suporta "/start?course=&amp;weekly=") - desempenho de cada Daily.</summary>
public class GetWeeklyDetailUseCase
{
    private readonly IWeeklyRepository _weeklyRepository;
    private readonly IMonthlyRepository _monthlyRepository;
    private readonly IUserForgejoAccountRepository _userForgejoAccountRepository;
    private readonly IUserRepository _userRepository;
    private readonly WeeklyProjectRepositoryProvisioner _repositoryProvisioner;

    public GetWeeklyDetailUseCase(
        IWeeklyRepository weeklyRepository, IMonthlyRepository monthlyRepository, IUserForgejoAccountRepository userForgejoAccountRepository,
        IUserRepository userRepository, WeeklyProjectRepositoryProvisioner repositoryProvisioner)
    {
        _weeklyRepository = weeklyRepository;
        _monthlyRepository = monthlyRepository;
        _userForgejoAccountRepository = userForgejoAccountRepository;
        _userRepository = userRepository;
        _repositoryProvisioner = repositoryProvisioner;
    }

    public async Task<WeeklyDetailDto> ExecuteAsync(Guid userId, Guid weeklyId, CancellationToken cancellationToken = default)
    {
        var weekly = await _weeklyRepository.GetByIdAsync(weeklyId, userId, cancellationToken)
            ?? throw new NotFoundException("semana_nao_encontrada", "Semana nao encontrada.");

        // Fase 29: CourseId nao mora na Weekly (instancia) - so em Monthly (template-level, ver
        // "Template vs Instancia" em docs/ARQUITETURA.md). 1 lookup extra, sem N+1 (endpoint de
        // 1 Weekly so).
        var monthly = await _monthlyRepository.GetByIdAsync(weekly.MonthlyId, cancellationToken)
            ?? throw new NotFoundException("mes_nao_encontrado", "Mes nao encontrado.");

        // Precisa de TODAS as Weeklies da matricula (nao so esta) pra saber qual Daily e a
        // "isNextInSequence" - ver DailySequencing (Focadu.Application.Dailies).
        var allWeeklies = await _weeklyRepository.GetByEnrollmentIdAsync(weekly.EnrollmentId, cancellationToken);
        var nextDailyId = DailySequencing.FindNext(allWeeklies)?.Id;

        // Titulo de cada dia pro frontend exibir "o que sera estudado" em vez de so "Dia N" -
        // Daily nao tem titulo proprio (so Weekly tem Theme), entao usa o titulo do CuratedContent
        // da atividade de Leitura do dia (Video como fallback se nao houver Leitura).
        var contentTitleById = weekly.Template.CuratedContents.ToDictionary(c => c.Id, c => c.Title);
        string? ResolveDailyTitle(Daily daily)
        {
            // Fase 69: a ponte antes da escolha da linguagem ainda aponta pra variante padrao - o
            // titulo dela seria o da linguagem errada.
            if (daily.RequiresProjectLanguage && weekly.Project?.Language is null)
                return "Ponte pro projeto";

            if (daily.Template.Title is { } dayTitle) return dayTitle;

            var material = daily.Activities.FirstOrDefault(a => a.Type == ActivityType.Reading)
                ?? daily.Activities.FirstOrDefault(a => a.Type == ActivityType.Video);
            return material?.ContentId is { } contentId ? contentTitleById.GetValueOrDefault(contentId) : null;
        }

        var dailyDtos = weekly.Dailies
            .OrderBy(d => d.DayNumber)
            .Select(d => new DailyOverviewDto(
                d.Id, d.DayNumber, d.Date, d.Status, d.IsReinforcement, d.PenaltyPoints, d.IsWeakDay,
                d.Id == nextDailyId, ResolveDailyTitle(d),
                d.ProgressActivities.Count,
                d.Activities.Count(a => d.Responses.Any(r => r.ActivityId == a.Id)),
                d.Activities.Count(a => d.Responses.Any(r => r.ActivityId == a.Id && r.Passed)),
                d.Template.IsBridge))
            .ToList();

        var contentDtos = weekly.Template.CuratedContents
            .Select(c => new CuratedContentDto(c.Id, c.Type, c.Title, c.ExternalUrl, c.BodyText))
            .ToList();

        WeeklyProjectDto? projectDto = null;
        if (weekly.Project is { } project)
        {
            // So busca a conta Forgejo quando ha projeto - evita 1 lookup extra em Weeklies sem
            // projeto (nao deveria existir na pratica, mas o campo e nullable no dominio).
            var forgejoAccount = await _userForgejoAccountRepository.GetByUserIdAsync(userId, cancellationToken);

            // Fase 105: projeto aberto e sem repositorio -> o fork sai agora (idempotente, falha nao derruba a tela).
            forgejoAccount = await _repositoryProvisioner.EnsureAsync(userId, weekly, forgejoAccount, cancellationToken);

            // Fase 59: as linguagens marcadas no perfil decidem se o aluno ja pode escolher a do
            // projeto (semana com variantes) - ver WeeklyProjectDtoMapper.
            var user = await _userRepository.GetByIdAsync(userId, cancellationToken);
            projectDto = WeeklyProjectDtoMapper.Build(weekly, project, forgejoAccount, user?.PreferredLanguages);
        }

        var reinforcementDtos = weekly.Reinforcements
            .Select(r => new WeeklyReinforcementSummaryDto(r.Id, weekly.Id, r.TriggeredAt, r.WeakDailyIds))
            .ToList();

        var certificationDtos = monthly.CertificationCoverages
            .Select(c => new CertificationCoverageDto(c.CertificationCode, c.CertificationName, c.Certifier, c.CoveredDomains))
            .ToList();

        return new WeeklyDetailDto(
            weekly.Id, weekly.MonthlyId, monthly.CourseId, weekly.Number, weekly.Title, weekly.Theme,
            dailyDtos, contentDtos, projectDto, reinforcementDtos, weekly.RequiresPublicationToUnlock(),
            weekly.HasPendingWeeklyReinforcement(), certificationDtos, weekly.Template.PracticeLanguage,
            weekly.Template.IsPracticeOnly, weekly.IsModuleComplete());
    }
}
