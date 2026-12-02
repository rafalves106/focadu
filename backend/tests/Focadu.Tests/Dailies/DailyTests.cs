using Focadu.Domain.Activities;
using Focadu.Domain.Enums;
using Focadu.Domain.Exceptions;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Dailies;

public class DailyTests
{
    [Fact]
    public void AddActivity_Reading_WithoutContentId_Throws()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);

        // Fase 115: VoiceSummary pode vir sem conteúdo (voz de recuperação do molde D2); Reading e Video, nunca.
        Assert.Throws<DomainException>(
            () => template.AddActivity(ActivityType.Reading, 0, AnswerMode.FreeText, prompt: "Leia."));
    }

    [Fact]
    public void AddActivity_VoiceSummary_WithContentId_Succeeds()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var contentId = Guid.NewGuid();

        var activity = template.AddActivity(
            ActivityType.VoiceSummary, 0, AnswerMode.FreeText, prompt: "Resuma o texto.", contentId: contentId);

        Assert.Equal(ActivityType.VoiceSummary, activity.Type);
        Assert.Equal(contentId, activity.ContentId);
    }

    // Reading/Video (Fase 7): mesma regra de ContentId obrigatorio do VoiceSummary - ver
    // DailyActivity.ctor.
    [Theory]
    [InlineData(ActivityType.Reading)]
    [InlineData(ActivityType.Video)]
    public void AddActivity_ReadingOrVideo_WithoutContentId_Throws(ActivityType type)
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);

        Assert.Throws<DomainException>(() => template.AddActivity(type, 0, AnswerMode.MultipleChoice));
    }

    [Theory]
    [InlineData(ActivityType.Reading)]
    [InlineData(ActivityType.Video)]
    public void AddActivity_ReadingOrVideo_WithContentId_Succeeds(ActivityType type)
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var contentId = Guid.NewGuid();

        var activity = template.AddActivity(type, 0, AnswerMode.MultipleChoice, contentId: contentId);

        Assert.Equal(type, activity.Type);
        Assert.Equal(contentId, activity.ContentId);
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(79, false)]
    [InlineData(80, true)]
    [InlineData(100, true)]
    public void SubmitActivityResponse_CalculatesPassedFromScore(int score, bool expectedPassed)
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();

        var response = daily.SubmitActivityResponse(activity.Id, score);

        Assert.Equal(expectedPassed, response.Passed);
        Assert.Equal(score, response.Score);
    }

    [Fact]
    public void SubmitActivityResponse_NeverOverwritesPreviousAttempts()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();

        daily.SubmitActivityResponse(activity.Id, 40);
        daily.SubmitActivityResponse(activity.Id, 90);

        var responses = DailyFixtures.ResponsesFor(daily, activity.Id).ToList();
        Assert.Equal(2, responses.Count);
        Assert.Equal(1, responses.First().AttemptNumber);
        Assert.Equal(2, responses.Last().AttemptNumber);
    }

    [Fact]
    public void SubmitActivityResponse_FailingResponses_IncrementPenaltyPoints()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var a1 = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var a2 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(a1.Id, 100); // passou, nao penaliza
        daily.SubmitActivityResponse(a2.Id, 10);  // reprovou, penaliza

        Assert.Equal(1, daily.PenaltyPoints);
    }

    [Fact]
    public void ShouldTriggerDailyReinforcement_BecomesTrue_AtThreePenaltyPoints()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var a1 = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var a2 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        var a3 = template.AddActivity(ActivityType.Quiz, 2, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(a1.Id, 0);
        daily.SubmitActivityResponse(a2.Id, 0);
        Assert.False(daily.ShouldTriggerDailyReinforcement());

        daily.SubmitActivityResponse(a3.Id, 0);

        Assert.Equal(3, daily.PenaltyPoints);
        Assert.True(daily.IsWeakDay);
        Assert.True(daily.ShouldTriggerDailyReinforcement());
    }

    [Fact]
    public void CreateDailyReinforcement_OnlyClonesActivitiesThatFailed_AndMarksSourceAsTriggered()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var passed = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var failed1 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        var failed2 = template.AddActivity(ActivityType.Quiz, 2, AnswerMode.MultipleChoice);
        var failed3 = template.AddActivity(ActivityType.Quiz, 3, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(passed.Id, 100);
        daily.SubmitActivityResponse(failed1.Id, 0);
        daily.SubmitActivityResponse(failed2.Id, 0);
        daily.SubmitActivityResponse(failed3.Id, 0);

        var reinforcementDaily = weekly.CreateDailyReinforcement(daily.Id, DailyFixtures.Today.AddDays(1));

        Assert.True(reinforcementDaily.IsReinforcement);
        Assert.Equal(3, reinforcementDaily.Activities.Count);
        Assert.True(daily.ReinforcementTriggered);
        Assert.Equal(reinforcementDaily.Id, daily.ReinforcementDailyId);
    }

    [Fact]
    public void AddDaily_NumberTakenByReinforcement_MovesTheReinforcementAndAddsTheDay()
    {
        // wstg, 02/12/2026: o reforco da sessao 19 tomou o numero 23; a sessao 23, publicada depois, nunca chegou ao aluno.
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var q1 = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var q2 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        var q3 = template.AddActivity(ActivityType.Quiz, 2, AnswerMode.MultipleChoice);
        daily.Start();
        daily.SubmitActivityResponse(q1.Id, 0);
        daily.SubmitActivityResponse(q2.Id, 0);
        daily.SubmitActivityResponse(q3.Id, 0);
        var reinforcement = weekly.CreateDailyReinforcement(daily.Id, DailyFixtures.Today.AddDays(1));
        var taken = reinforcement.DayNumber;
        Assert.True(taken > 1);

        var laterTemplate = weekly.Template.AddDailyTemplate(taken);
        var added = weekly.AddDaily(laterTemplate, DailyFixtures.Today.AddDays(1));

        Assert.Equal(taken, added.DayNumber);
        Assert.False(added.IsReinforcement);
        Assert.True(reinforcement.IsReinforcement);
        Assert.True(reinforcement.DayNumber > taken);
        Assert.Equal(weekly.Dailies.Count, weekly.Dailies.Select(d => d.DayNumber).Distinct().Count());
    }

    [Fact]
    public void AddDaily_NumberTakenByCurricularDay_StillThrows()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        weekly.AddDaily(template, DailyFixtures.Today);

        Assert.Throws<DomainException>(() => weekly.AddDaily(template, DailyFixtures.Today));
    }

    [Fact]
    public void CreateDailyReinforcement_PrependsOriginalReadingOrVideo_BeforeFailedVoiceSummary()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var readingContentId = Guid.NewGuid();
        var videoContentId = Guid.NewGuid();
        var reading = template.AddActivity(ActivityType.Reading, 0, AnswerMode.MultipleChoice, contentId: readingContentId);
        var readingSummary = template.AddActivity(ActivityType.VoiceSummary, 1, AnswerMode.FreeText, contentId: readingContentId);
        template.AddActivity(ActivityType.Video, 2, AnswerMode.MultipleChoice, contentId: videoContentId);
        var videoSummary = template.AddActivity(ActivityType.VoiceSummary, 3, AnswerMode.FreeText, contentId: videoContentId);
        var failedQuiz = template.AddActivity(ActivityType.Quiz, 4, AnswerMode.MultipleChoice);
        // Threshold de reforco diario e 3 (ver EvaluationPolicy) - so o quiz e o resumo da leitura falham,
        // o resumo do video passa (nao deveria ganhar material na frente).
        template.AddActivity(ActivityType.Quiz, 5, AnswerMode.MultipleChoice);
        template.AddActivity(ActivityType.Quiz, 6, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(reading.Id, 100);
        daily.SubmitActivityResponse(readingSummary.Id, 0);
        daily.SubmitActivityResponse(videoSummary.Id, 100);
        daily.SubmitActivityResponse(failedQuiz.Id, 0);
        daily.SubmitActivityResponse(daily.Activities.Single(a => a.OrderIndex == 5).Id, 0);
        daily.SubmitActivityResponse(daily.Activities.Single(a => a.OrderIndex == 6).Id, 0);

        var reinforcementDaily = weekly.CreateDailyReinforcement(daily.Id, DailyFixtures.Today.AddDays(1));

        var types = reinforcementDaily.Activities.OrderBy(a => a.OrderIndex).Select(a => a.Type).ToList();
        Assert.Equal([ActivityType.Reading, ActivityType.VoiceSummary, ActivityType.Quiz, ActivityType.Quiz, ActivityType.Quiz], types);
    }

    [Fact]
    public void CreateDailyReinforcement_Throws_WhenPenaltyThresholdNotReached()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(activity.Id, 0);

        Assert.Throws<DomainException>(() => weekly.CreateDailyReinforcement(daily.Id, DailyFixtures.Today.AddDays(1)));
    }

    // Fase 15: AllActivitiesPassed (Bonus de Superacao).

    [Fact]
    public void AllActivitiesPassed_True_WhenEveryActivityHasAPassingLatestAttempt()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var a1 = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var a2 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(a1.Id, 100);
        daily.SubmitActivityResponse(a2.Id, 100);

        Assert.True(daily.AllActivitiesPassed());
    }

    [Fact]
    public void AllActivitiesPassed_False_WhenAnyActivityStillFailing()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var a1 = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var a2 = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(a1.Id, 100);
        daily.SubmitActivityResponse(a2.Id, 0);

        Assert.False(daily.AllActivitiesPassed());
    }

    [Fact]
    public void AllActivitiesPassed_UsesLatestAttempt_NotFirst()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();

        daily.SubmitActivityResponse(activity.Id, 0); // 1a tentativa: reprovou
        daily.SubmitActivityResponse(activity.Id, 100); // 2a tentativa: aprovou

        Assert.True(daily.AllActivitiesPassed());
    }

    [Fact]
    public void AllActivitiesPassed_False_WhenAnyActivityNeverAnswered()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        daily.Start();

        Assert.False(daily.AllActivitiesPassed());
    }

    // Fase 16: CalculateScore (Score de Estudo).

    [Fact]
    public void CalculateScore_Null_WhenNoEvaluableActivityHasAResponseYet()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);

        Assert.Null(daily.CalculateScore());
    }

    [Fact]
    public void CalculateScore_SimpleAverage_ForEquallyWeightedActivities()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var quiz = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        var wordMatch = template.AddActivity(ActivityType.WordMatch, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(quiz.Id, 100);
        daily.SubmitActivityResponse(wordMatch.Id, 60);

        // Quiz e WordMatch pesam igual (DefaultActivityWeight) - media simples.
        Assert.Equal(80, daily.CalculateScore());
    }

    [Fact]
    public void CalculateScore_WeighsVoiceSummaryDouble()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var quiz = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice); // peso 1
        var voice = template.AddActivity(
            ActivityType.VoiceSummary, 1, AnswerMode.FreeText, prompt: "Resuma.", contentId: Guid.NewGuid()); // peso 2
        daily.Start();

        daily.SubmitActivityResponse(quiz.Id, 100);
        daily.SubmitActivityResponse(voice.Id, 40);

        // (1*100 + 2*40) / (1+2) = 180/3 = 60.
        Assert.Equal(60, daily.CalculateScore());
    }

    [Fact]
    public void CalculateScore_ExcludesReadingAndVideo()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var reading = template.AddActivity(ActivityType.Reading, 0, AnswerMode.MultipleChoice, contentId: Guid.NewGuid());
        var quiz = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(reading.Id, 100); // sempre 100, mas nao deveria contar
        daily.SubmitActivityResponse(quiz.Id, 40);

        // Se Reading contasse, a media seria 70 - so o Quiz deve contar.
        Assert.Equal(40, daily.CalculateScore());
    }

    [Fact]
    public void CalculateScore_UsesLatestAttempt_NotFirst()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();

        daily.SubmitActivityResponse(activity.Id, 20);
        daily.SubmitActivityResponse(activity.Id, 90);

        Assert.Equal(90, daily.CalculateScore());
    }

    [Fact]
    public void CalculateScore_Null_ForReinforcementDaily()
    {
        var weekly = DailyFixtures.NewWeekly();
        var weakDaily = DailyFixtures.NewWeakDaily(weekly, 1, DailyFixtures.Today);
        var reinforcementDaily = weekly.CreateDailyReinforcement(weakDaily.Id, DailyFixtures.Today.AddDays(1));
        reinforcementDaily.Start();
        foreach (var activity in reinforcementDaily.Activities)
        {
            reinforcementDaily.SubmitActivityResponse(activity.Id, 100);
        }

        Assert.Null(reinforcementDaily.CalculateScore());
    }

    [Fact]
    public void Replay_AfterFirstCompletion_NeverAddsNewPenalty()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(activity.Id, 100);
        daily.Complete();

        Assert.True(daily.HasEverCompleted);
        Assert.Equal(0, daily.PenaltyPoints);

        // repeticao (replay): falha desta vez, mas nao pode gerar penalidade nova.
        daily.SubmitActivityResponse(activity.Id, 10);

        Assert.Equal(0, daily.PenaltyPoints);
        Assert.Equal(2, DailyFixtures.ResponsesFor(daily, activity.Id).Count());
        Assert.False(daily.ShouldTriggerDailyReinforcement());
    }

    // --- Fase 115 (molde D2) ---

    [Fact]
    public void BetQuiz_WrongAnswer_DoesNotCountAsMistake()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var bet = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        bet.MarkAsBet();
        var quiz = template.AddActivity(ActivityType.Quiz, 1, AnswerMode.MultipleChoice);
        daily.Start();

        daily.SubmitActivityResponse(bet.Id, 0);
        Assert.Equal(0, daily.PenaltyPoints);
        Assert.True(template.IsPrediction(bet));
        Assert.False(template.IsPrediction(quiz));
        Assert.False(daily.CountsAsMistake(bet));
    }

    [Fact]
    public void MarkAsBet_OnlyOnQuiz()
    {
        var template = DailyFixtures.NewWeekly().Template.AddDailyTemplate(1);
        var cloze = template.AddActivity(ActivityType.Cloze, 0, AnswerMode.FreeText);
        Assert.Equal("aposta_invalida", Assert.Throws<DomainException>(() => cloze.MarkAsBet()).Code);
    }

    [Fact]
    public void RetrievalVoice_WithoutContent_IsAllowed_AndReinforcementKeepsTheReferenceAnswer()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        var voices = Enumerable.Range(0, 3).Select(i =>
        {
            var voice = template.AddActivity(ActivityType.VoiceSummary, i, AnswerMode.FreeText, "O que a sessão 1 ensinou?");
            voice.ConfigureVoiceQuestion("O guia é um framework, não um checklist.", null, false, null);
            return voice;
        }).ToList();
        daily.Start();
        foreach (var voice in voices)
            daily.SubmitActivityResponse(voice.Id, 30);

        var reinforcement = weekly.CreateDailyReinforcement(daily.Id, DailyFixtures.Today);

        Assert.Null(voices[0].ContentId);
        Assert.Equal(3, reinforcement.Activities.Count);
        Assert.All(reinforcement.Activities, a => Assert.Equal("O guia é um framework, não um checklist.", a.ReferenceAnswer));
    }

    [Fact]
    public void FinalQuestion_AcceptsTwoOrThreeTopics()
    {
        var template = DailyFixtures.NewWeekly().Template.AddDailyTemplate(1);
        var content = Guid.NewGuid();
        var two = template.AddActivity(ActivityType.VoiceSummary, 0, AnswerMode.FreeText, "p", content);
        two.ConfigureVoiceQuestion("r", null, true, ["a", "b"]);
        Assert.Equal(2, two.Topics.Count);

        var one = template.AddActivity(ActivityType.VoiceSummary, 1, AnswerMode.FreeText, "p", content);
        Assert.Equal("topicos_invalidos", Assert.Throws<DomainException>(() => one.ConfigureVoiceQuestion("r", null, true, ["a"])).Code);
    }
}
