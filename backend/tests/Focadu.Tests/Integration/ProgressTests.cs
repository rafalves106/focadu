using Focadu.Application.Integration;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Weeklies;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Integration;

/// <summary>Fase 124: progresso da integracao - alvos so de dia aberto, nota so de dia concluido, semanas filtradas.</summary>
public class ProgressTests
{
    private static readonly DateOnly Today = DailyFixtures.Today;

    private static Daily AddDay(Weekly weekly, int dayNumber, bool targets = true)
    {
        var template = weekly.Template.AddDailyTemplate(dayNumber);
        if (targets) template.SetCurationInfo("v1", "h", [new LearningTarget("t1", "alvo um"), new LearningTarget("t2", "alvo dois")]);
        template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        return weekly.AddDaily(template, Today);
    }

    [Fact]
    public void ToDaily_HidesTargetsAndScoreUntilTheDayIsOpenOrDone()
    {
        var weekly = DailyFixtures.NewWeekly();
        var locked = AddDay(weekly, 1);
        var inProgress = AddDay(weekly, 2);
        inProgress.Start();
        var completed = AddDay(weekly, 3);
        completed.Start();
        completed.SubmitActivityResponse(completed.Activities.First().Id, 100);
        completed.Complete();

        Assert.Empty(GetProgressUseCase.ToDaily(weekly, locked).Targets);
        Assert.Null(GetProgressUseCase.ToDaily(weekly, locked).Score);
        Assert.Equal(2, GetProgressUseCase.ToDaily(weekly, inProgress).Targets.Count);
        Assert.Null(GetProgressUseCase.ToDaily(weekly, inProgress).Score);
        var done = GetProgressUseCase.ToDaily(weekly, completed);
        Assert.Equal(2, done.Targets.Count);
        Assert.NotNull(done.CompletedAtUtc);
        Assert.NotNull(done.Score);
        Assert.Equal(1, done.CompletedActivities);
    }

    [Fact]
    public void BuildWeeks_KeepsOnlyWeeksWithCompletionInRangeOrTheCurrentOne()
    {
        var old = DailyFixtures.NewWeekly(1);
        var oldDay = AddDay(old, 1);
        oldDay.Start();
        oldDay.Complete();
        var recent = DailyFixtures.NewWeekly(2);
        var recentDay = AddDay(recent, 2);
        recentDay.Start();
        recentDay.Complete();
        var current = DailyFixtures.NewWeekly(3);
        AddDay(current, 3);
        var weeklies = new List<Weekly> { old, recent, current };

        var inRange = GetProgressUseCase.BuildWeeks(weeklies, Today, Today);
        Assert.Equal([1, 2, 3], inRange.Select(w => w.WeekNumber).ToList()); // as duas concluidas hoje + a corrente
        Assert.Equal([false, false, true], inRange.Select(w => w.IsCurrent).ToList());

        var past = GetProgressUseCase.BuildWeeks(weeklies, Today.AddDays(-30), Today.AddDays(-20));
        Assert.Equal([3], past.Select(w => w.WeekNumber).ToList()); // so a corrente
    }

    [Fact]
    public void BuildWeeks_ProjectHasStatusOnlyAndScoreOnlyWhenEvaluated()
    {
        var withProject = DailyFixtures.NewWeekly(1);
        withProject.InitializeProject();
        AddDay(withProject, 1);
        var withoutProject = DailyFixtures.NewWeekly(2);
        AddDay(withoutProject, 2);

        var pending = GetProgressUseCase.BuildWeeks([withProject, withoutProject], Today, Today);
        Assert.Equal(WeeklyProjectStatus.Pending, pending.Single(w => w.WeekNumber == 1).Project!.Status);
        Assert.Null(pending.Single(w => w.WeekNumber == 1).Project!.Score);

        withProject.Project!.Submit("https://exemplo/repo");
        var submitted = GetProgressUseCase.BuildWeeks([withProject], Today, Today).Single().Project!;
        Assert.Equal(WeeklyProjectStatus.Submitted, submitted.Status);
        Assert.Null(submitted.Score);

        withProject.Project.Evaluate(88, "bom");
        var evaluated = GetProgressUseCase.BuildWeeks([withProject], Today, Today).Single().Project!;
        Assert.Equal(88, evaluated.Score);
        Assert.NotNull(evaluated.EvaluatedAtUtc);
    }

    [Fact]
    public void CurrentWeek_IsTheOneOfTheNextDailyOrTheLastWhenEverythingIsDone()
    {
        var first = DailyFixtures.NewWeekly(1);
        var d1 = AddDay(first, 1);
        d1.Start();
        d1.Complete();
        var second = DailyFixtures.NewWeekly(2);
        var d2 = AddDay(second, 2);

        Assert.Equal(2, GetProgressUseCase.CurrentWeek([first, second])!.Number);

        d2.Start();
        d2.Complete();
        Assert.Equal(2, GetProgressUseCase.CurrentWeek([first, second])!.Number);
    }
}
