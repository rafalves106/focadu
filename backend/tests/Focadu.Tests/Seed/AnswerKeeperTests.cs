using System.Linq;
using Focadu.Application.Seed;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Weeklies;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Seed;

/// <summary>Fase 127: reimportar um dia (`--manter-respostas`) sem perder as respostas dos alunos.</summary>
public class AnswerKeeperTests
{
    private static string DayJson(string video = "", string videoContent = "", string prompt = "Pergunta?") => $$"""
    {
      "dayNumber": 1,
      "curatedContents": [ {{videoContent}} { "ref": "b1", "type": "Reading", "title": "Bloco", "bodyText": "Texto." } ],
      "activities": [
        { "type": "Quiz", "answerMode": "MultipleChoice", "prompt": "{{prompt}}", "quizOptions": [ { "text": "a", "isCorrect": true }, { "text": "b", "isCorrect": false } ] },
        {{video}}
        { "type": "Reading", "answerMode": "MultipleChoice", "contentRef": "b1" },
        { "type": "Quiz", "answerMode": "MultipleChoice", "prompt": "Outra?", "quizOptions": [ { "text": "a", "isCorrect": true }, { "text": "b", "isCorrect": false } ] }
      ]
    }
    """;

    private static readonly string WithVideo = DayJson(
        """{ "type": "Video", "answerMode": "MultipleChoice", "contentRef": "v" },""",
        """{ "ref": "v", "type": "Video", "title": "Video", "externalUrl": "/videos/x.mp4" },""");

    /// <summary>Troca o dia como o caso de uso faz e devolve o plano aplicado.</summary>
    private static AnswerKeeperPlan Reimport(Weekly weekly, Daily daily, string json)
    {
        var template = daily.Template;
        var before = template.Activities.OrderBy(a => a.OrderIndex).ToList();
        var plan = AnswerKeeper.Plan(before.Select(a => (a.Type, a.Prompt)).ToList(), CuratedDayImporter.PeekActivities(json));
        Assert.Null(plan.Refusal);
        CuratedDayImporter.ReplaceDay(weekly.Template, template, json);
        var after = template.Activities.OrderBy(a => a.OrderIndex).ToList();
        daily.KeepAnswersAfterTemplateRefresh(plan.Pairs.ToDictionary(p => before[p.From].Id, p => after[p.To].Id));
        return plan;
    }

    private static (Weekly Weekly, Daily Daily) AnsweredDay(bool complete)
    {
        var weekly = DailyFixtures.NewWeekly();
        CuratedDayImporter.Import(weekly.Template, DayJson());
        var daily = weekly.AddDaily(weekly.Template.DailyTemplates.Single(), DailyFixtures.Today);
        daily.Start();
        var activities = daily.Activities.OrderBy(a => a.OrderIndex).ToList();
        daily.SubmitActivityResponse(activities[0].Id, 0);
        daily.SubmitActivityResponse(activities[0].Id, 100, transcript: "segunda");
        daily.SubmitActivityResponse(activities[1].Id, 100);
        if (complete)
        {
            daily.SubmitActivityResponse(activities[2].Id, 0);
            daily.Complete();
        }
        return (weekly, daily);
    }

    [Fact]
    public void VideoEntersACompletedDay_KeepingAnswersScoreAndCompletion()
    {
        var (weekly, daily) = AnsweredDay(complete: true);
        var (score, penalty, completedAt) = (daily.CalculateScore(), daily.PenaltyPoints, daily.CompletedAt);

        Reimport(weekly, daily, WithVideo);

        var activities = daily.Activities.OrderBy(a => a.OrderIndex).ToList();
        Assert.Equal([ActivityType.Quiz, ActivityType.Video, ActivityType.Reading, ActivityType.Quiz], activities.Select(a => a.Type));
        Assert.Equal([0, 100], daily.Responses.Where(r => r.ActivityId == activities[0].Id).OrderBy(r => r.AttemptNumber).Select(r => r.Score));
        Assert.Equal("segunda", daily.Responses.Single(r => r.ActivityId == activities[0].Id && r.AttemptNumber == 2).Transcript);
        Assert.Single(daily.Responses, r => r.ActivityId == activities[2].Id);
        Assert.Single(daily.Responses, r => r.ActivityId == activities[3].Id);
        Assert.Equal(4, daily.Responses.Count);
        Assert.Equal(score, daily.CalculateScore());
        Assert.Equal(penalty, daily.PenaltyPoints);
        Assert.Equal(completedAt, daily.CompletedAt);
        // O video novo nao deixa o dia pronto com cara de incompleto; depois de assistido, conta.
        Assert.Equal(3, daily.ProgressActivities.Count);
        daily.SubmitActivityResponse(activities[1].Id, 100);
        Assert.Equal(4, daily.ProgressActivities.Count);
    }

    [Fact]
    public void VideoEntersADayInProgress_KeepingWhatWasAnsweredAndAskingForTheVideo()
    {
        var (weekly, daily) = AnsweredDay(complete: false);
        Reimport(weekly, daily, WithVideo);

        var pending = daily.Activities.OrderBy(a => a.OrderIndex).Where(a => daily.Responses.All(r => r.ActivityId != a.Id)).Select(a => a.Type);
        Assert.Equal([ActivityType.Video, ActivityType.Quiz], pending);
        Assert.Equal(DailyStatus.InProgress, daily.Status);
        Assert.Equal(1, daily.PenaltyPoints);
        Assert.Equal(4, daily.ProgressActivities.Count);
    }

    [Fact]
    public void Plan_CountsChangedPrompts()
    {
        var (weekly, daily) = AnsweredDay(complete: true);
        Assert.Equal(1, Reimport(weekly, daily, DayJson(prompt: "Pergunta corrigida?")).ChangedPrompts);
    }

    [Fact]
    public void Plan_RefusesWhenTheQuestionsAreOthers()
    {
        (ActivityType, string?)[] before = [(ActivityType.Quiz, null), (ActivityType.Reading, null)];
        Assert.NotNull(AnswerKeeper.Plan(before, [(ActivityType.Quiz, null)]).Refusal);
        Assert.NotNull(AnswerKeeper.Plan(before, [(ActivityType.Reading, null), (ActivityType.Quiz, null)]).Refusal);
    }
}
