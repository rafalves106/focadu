using Focadu.Domain.Enums;

namespace Focadu.Application.Seed;

/// <summary>
/// Fase 127: casa as atividades do dia que esta no banco com as do arquivo, para o importador trocar o dia sem perder as
/// respostas dos alunos (<c>--manter-respostas</c>). So aceita quando as perguntas sao as mesmas: tirando os videos, os
/// tipos precisam bater um a um, na ordem. Pura, para teste.
/// </summary>
public static class AnswerKeeper
{
    public static AnswerKeeperPlan Plan(
        IReadOnlyList<(ActivityType Type, string? Prompt)> before, IReadOnlyList<(ActivityType Type, string? Prompt)> after)
    {
        var from = IndexesWithoutVideo(before);
        var to = IndexesWithoutVideo(after);
        if (from.Count != to.Count)
            return new AnswerKeeperPlan([], 0, $"o banco tem {from.Count} atividades sem contar video e o arquivo tem {to.Count}");
        for (var i = 0; i < from.Count; i++)
            if (before[from[i]].Type != after[to[i]].Type)
                return new AnswerKeeperPlan([], 0, $"a atividade {i + 1} era {before[from[i]].Type} e virou {after[to[i]].Type}");

        var pairs = from.Zip(to).Select(p => (From: p.First, To: p.Second)).ToList();
        var changed = pairs.Count(p => (before[p.From].Prompt ?? "") != (after[p.To].Prompt ?? ""));

        // O video que ja existia so guarda "assistiu": casa pela ordem, e o que sobrar fica sem par.
        var videos = Indexes(before, video: true).Zip(Indexes(after, video: true)).Select(p => (From: p.First, To: p.Second));
        return new AnswerKeeperPlan([.. pairs, .. videos], changed, null);
    }

    private static List<int> IndexesWithoutVideo(IReadOnlyList<(ActivityType Type, string? Prompt)> list) => Indexes(list, video: false);

    private static List<int> Indexes(IReadOnlyList<(ActivityType Type, string? Prompt)> list, bool video) =>
        Enumerable.Range(0, list.Count).Where(i => (list[i].Type == ActivityType.Video) == video).ToList();
}

/// <param name="Pairs">Posicao antiga e nova de cada atividade mantida.</param>
/// <param name="ChangedPrompts">Perguntas mantidas cujo enunciado mudou (quem importa confere se ainda e a mesma pergunta).</param>
/// <param name="Refusal">Motivo da recusa, ou nulo.</param>
public record AnswerKeeperPlan(IReadOnlyList<(int From, int To)> Pairs, int ChangedPrompts, string? Refusal);
