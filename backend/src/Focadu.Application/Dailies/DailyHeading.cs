using Focadu.Domain.Dailies;
using Focadu.Domain.Weeklies;

namespace Focadu.Application.Dailies;

/// <summary>Fase 122: um alvo de aprendizagem do dia (texto que o aluno ja le na tela do dia, nunca gabarito).</summary>
public record DailyTargetDto(string Id, string Text);

/// <summary>
/// Fase 122: titulo e alvos de aprendizagem de uma Daily, pra quem so planeja (a integracao com o Muse). Mesma regra de
/// titulo do caderninho (<c>NotesReviewRules.Material</c>): o nome do dia (<c>DailyTemplate.Title</c>, Fase 120) ou, sem ele,
/// o titulo da primeira leitura. No reforco, o conteudo e os alvos sao do dia de origem (o reforco so repete as atividades erradas).
/// </summary>
internal static class DailyHeading
{
    public static (string? Title, IReadOnlyList<DailyTargetDto> Targets) Resolve(Weekly weekly, Daily daily)
    {
        var source = daily.IsReinforcement ? weekly.FindReinforcementSource(daily.Id) ?? daily : daily;
        return (Title(weekly, source), source.Template.Targets.Select(t => new DailyTargetDto(t.Id, t.Text)).ToList());
    }

    internal static string? Title(Weekly weekly, Daily source)
    {
        if (!string.IsNullOrWhiteSpace(source.Template.Title)) return source.Template.Title;
        return source.Activities
            .OrderBy(a => a.OrderIndex)
            .Where(a => a.ContentId is not null)
            .Select(a => weekly.Template.CuratedContents.FirstOrDefault(c => c.Id == a.ContentId))
            .FirstOrDefault(c => c is not null && !string.IsNullOrWhiteSpace(c.BodyText))?.Title;
    }
}
