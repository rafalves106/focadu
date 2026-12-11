using Focadu.Application.Dailies;
using Focadu.Application.Exceptions;
using Focadu.Domain.Activities;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Policies;
using Focadu.Domain.Repositories;
using Focadu.Domain.Weeklies;
using Focadu.Application.Notes;

namespace Focadu.Application.Integration;

/// <summary>
/// Fase 123 (2A): leitura das fontes de revisao espacada de UM curso do dono. Reaproveita os repositorios e o grafo
/// Enrollment -> Weekly -> Daily dos casos de uso do caderninho; nao chama Groq e nao grava nada. Regras de seguranca
/// pedagogica em <see cref="WeakResponses"/> e <see cref="NewTerms"/> (funcoes puras, testadas).
/// </summary>
public class GetReviewSourcesUseCase
{
    private readonly IEnrollmentRepository _enrollmentRepository;
    private readonly IWeeklyRepository _weeklyRepository;
    private readonly INoteRepository _noteRepository;
    private readonly INotesReviewRepository _reviewRepository;

    public GetReviewSourcesUseCase(
        IEnrollmentRepository enrollmentRepository, IWeeklyRepository weeklyRepository, INoteRepository noteRepository,
        INotesReviewRepository reviewRepository)
    {
        _enrollmentRepository = enrollmentRepository;
        _weeklyRepository = weeklyRepository;
        _noteRepository = noteRepository;
        _reviewRepository = reviewRepository;
    }

    public async Task<IntegrationReviewSourcesDto> ExecuteAsync(Guid userId, Guid courseId, DateTime? sinceUtc, CancellationToken cancellationToken = default)
    {
        var enrollment = await _enrollmentRepository.GetByUserAndCourseAsync(userId, courseId, cancellationToken)
            ?? throw new NotFoundException("matricula_nao_encontrada", "Usuario nao esta matriculado neste curso.");

        var weeklies = await _weeklyRepository.GetByEnrollmentIdAsync(enrollment.Id, cancellationToken);
        var weeklyByDaily = weeklies.SelectMany(w => w.Dailies.Select(d => (d.Id, w))).ToDictionary(x => x.Id, x => x.w);
        var weeklyByProject = weeklies.Where(w => w.Project is not null).ToDictionary(w => w.Project!.Id);

        var rawNotes = await _noteRepository.ListByUserAndContextIdsAsync(
            userId, weeklyByDaily.Keys.ToList(), weeklyByProject.Keys.ToList(), cancellationToken);
        var notes = rawNotes
            .Select(n => NoteDto.From(n, n.DailyId is { } d ? weeklyByDaily[d] : weeklyByProject[n.WeeklyProjectId!.Value]))
            .Where(n => sinceUtc is null || n.UpdatedAt >= sinceUtc)
            .OrderByDescending(n => n.DailyDate).ThenByDescending(n => n.CreatedAt)
            .Select(n => new ReviewNoteDto(n.Id, n.DailyId, n.WeeklyProjectId, n.WeekNumber, n.DayNumber, n.DailyDate, n.Content, n.Tags, n.CreatedAt, n.UpdatedAt))
            .ToList();

        var reviews = (await _reviewRepository.ListByUserAndDailyIdsAsync(userId, weeklyByDaily.Keys.ToList(), cancellationToken))
            .Where(r => sinceUtc is null || r.CreatedAt >= sinceUtc)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r =>
            {
                var weekly = weeklyByDaily[r.DailyId];
                return new ReviewNotesReviewDto(r.DailyId, weekly.Dailies.First(d => d.Id == r.DailyId).DayNumber, weekly.Number, r.CreatedAt);
            })
            .ToList();

        return new IntegrationReviewSourcesDto(courseId, notes, WeakResponses(weeklies, sinceUtc), NewTerms(weeklies), reviews);
    }

    /// <summary>
    /// Respostas ja corrigidas com nota abaixo de <see cref="EvaluationPolicy.PassingScore"/>. So campos que o app mostrou ao aluno
    /// depois da resposta: nota, feedback da IA e, na conversa por voz, os pontos a melhorar e a resposta de referencia.
    /// Sem enunciado, opcoes, transcricao, codigo do aluno nem solucao de passo.
    /// </summary>
    internal static List<ReviewWeakResponseDto> WeakResponses(IEnumerable<Weekly> weeklies, DateTime? sinceUtc)
    {
        var result = new List<ReviewWeakResponseDto>();
        foreach (var weekly in weeklies)
            foreach (var daily in weekly.Dailies)
            {
                var activities = daily.Activities.ToDictionary(a => a.Id);
                var targetTexts = DailyHeading.Resolve(weekly, daily).Targets.GroupBy(t => t.Id).ToDictionary(g => g.Key, g => g.First().Text);
                foreach (var r in daily.Responses.Where(r => r.Score < EvaluationPolicy.PassingScore))
                {
                    if (!activities.TryGetValue(r.ActivityId, out var activity)) continue;
                    if (sinceUtc is not null && r.CreatedAt < sinceUtc) continue;
                    // So a devolutiva de voz carrega a resposta de referencia; nos demais tipos o campo nem existe.
                    var isVoice = activity.Type == ActivityType.VoiceSummary;
                    // AiFeedback so e do servidor na voz e no passo de codigo; nos demais tipos a rota de resposta aceita texto do cliente.
                    var serverFeedback = activity.Type is ActivityType.VoiceSummary or ActivityType.CodeStep;
                    result.Add(new ReviewWeakResponseDto(
                        daily.Id, daily.DayNumber, weekly.Number, daily.IsReinforcement, activity.Type, activity.OrderIndex, activity.Target,
                        activity.Target is { } tid ? targetTexts.GetValueOrDefault(tid) : null,
                        r.Score, r.AttemptNumber, r.CreatedAt, serverFeedback ? r.AiFeedback : null,
                        isVoice ? r.ImprovementPoints : null, isVoice ? r.CorrectAnswer : null,
                        daily.CompletedAt is { } done && r.CreatedAt > done,
                        daily.Responses.Any(o => o.ActivityId == r.ActivityId && o.AttemptNumber > r.AttemptNumber && o.Passed),
                        daily.CountsAsMistake(activity)));
                }
            }
        return result.OrderByDescending(r => r.AnsweredAtUtc).ToList();
    }

    /// <summary>Termos novos so de dia concluido (Status Completed): num dia em andamento o termo pode ser a resposta de um Quiz ou Cloze ainda nao respondido (decisao do dono, Fase 2).</summary>
    internal static List<ReviewNewTermsDto> NewTerms(IEnumerable<Weekly> weeklies)
    {
        var result = new List<ReviewNewTermsDto>();
        foreach (var weekly in weeklies)
            foreach (var daily in weekly.Dailies.Where(d => !d.IsReinforcement && d.Status == DailyStatus.Completed))
            {
                var terms = daily.Template.NewTerms;
                if (terms.Count == 0) continue;
                result.Add(new ReviewNewTermsDto(daily.Id, daily.DayNumber, weekly.Number, DailyHeading.Title(weekly, daily), terms));
            }
        return result.OrderBy(t => t.WeekNumber).ThenBy(t => t.DayNumber).ToList();
    }
}
