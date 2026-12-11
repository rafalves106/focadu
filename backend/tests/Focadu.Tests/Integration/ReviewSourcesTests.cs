using Focadu.Application.Integration;
using Focadu.Domain.Enums;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Integration;

/// <summary>Fase 123: fontes de revisao da integracao - so o que o aluno ja viu, sem gabarito antecipado.</summary>
public class ReviewSourcesTests
{
    [Fact]
    public void WeakResponses_KeepsOnlyScoresBelowPassing_WithoutAnswerKeyOrTranscript()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var quiz = template.AddActivity(ActivityType.Quiz, 0, AnswerMode.MultipleChoice);
        quiz.SetTarget("t1");
        template.SetCurationInfo("v1", "h", [new Focadu.Domain.Dailies.LearningTarget("t1", "alvo um"), new Focadu.Domain.Dailies.LearningTarget("t2", "alvo dois")]);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(quiz.Id, 0, transcript: "texto do aluno");
        daily.SubmitActivityResponse(quiz.Id, 100);

        var result = GetReviewSourcesUseCase.WeakResponses([weekly], null);

        var weak = Assert.Single(result);
        Assert.Equal(0, weak.Score);
        Assert.Equal("t1", weak.Target);
        Assert.Equal("alvo um", weak.TargetText);
        Assert.True(weak.PassedLater);
        Assert.Null(weak.CorrectAnswer);
        Assert.Null(weak.ImprovementPoints);
    }

    [Fact]
    public void WeakResponses_ExposesVoiceDebriefOnlyForVoiceActivities()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var content = weekly.Template.AddCuratedContent(CuratedContentType.Reading, "Bloco", bodyText: "texto");
        var voice = template.AddActivity(ActivityType.VoiceSummary, 0, AnswerMode.FreeText, "Pergunta?", content.Id);
        voice.ConfigureVoiceQuestion("Resposta de referencia.", "dica", isFinal: false, topics: null);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(voice.Id, 50, "fala", null, null, "faltou X", correctAnswer: "Resposta de referencia.", improvementPoints: "faltou X");

        var weak = Assert.Single(GetReviewSourcesUseCase.WeakResponses([weekly], null));

        Assert.Equal("faltou X", weak.AiFeedback);
        Assert.Equal("Resposta de referencia.", weak.CorrectAnswer);
        Assert.False(weak.PassedLater);
    }

    [Fact]
    public void WeakResponses_DropsClientSuppliedFeedbackOfNonServerTypes()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, quiz) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(quiz.Id, 0, aiFeedback: "texto livre vindo do cliente");

        var weak = Assert.Single(GetReviewSourcesUseCase.WeakResponses([weekly], null));

        Assert.Null(weak.AiFeedback);
        Assert.True(weak.CountsAsMistake);
    }

    [Fact]
    public void WeakResponses_FlagsCodeStepAttemptsAsNotAMistake()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var step = template.AddActivity(ActivityType.CodeStep, 0, AnswerMode.FreeText);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(step.Id, 0, "codigo", null, "saida", "ajuste isto");

        var weak = Assert.Single(GetReviewSourcesUseCase.WeakResponses([weekly], null));

        Assert.False(weak.CountsAsMistake);
        Assert.Equal("ajuste isto", weak.AiFeedback);
    }

    [Fact]
    public void WeakResponses_RespectsSince()
    {
        var weekly = DailyFixtures.NewWeekly();
        var (daily, activity) = DailyFixtures.NewDailyWithOneActivity(weekly, 1, DailyFixtures.Today);
        daily.Start();
        daily.SubmitActivityResponse(activity.Id, 10);

        Assert.Empty(GetReviewSourcesUseCase.WeakResponses([weekly], DateTime.UtcNow.AddMinutes(1)));
        Assert.Single(GetReviewSourcesUseCase.WeakResponses([weekly], DateTime.UtcNow.AddMinutes(-1)));
    }

    [Fact]
    public void NewTerms_OnlyForCompletedDays()
    {
        var weekly = DailyFixtures.NewWeekly();
        var completed = weekly.Template.AddDailyTemplate(1);
        completed.SetNewTerms(["cookie", "Cookie", "sessao"]);
        var inProgress = weekly.Template.AddDailyTemplate(2);
        inProgress.SetNewTerms(["csrf"]);
        var notStarted = weekly.Template.AddDailyTemplate(3);
        notStarted.SetNewTerms(["xss"]);
        var done = weekly.AddDaily(completed, DailyFixtures.Today);
        done.Start();
        done.Complete();
        weekly.AddDaily(inProgress, DailyFixtures.Today).Start();
        weekly.AddDaily(notStarted, DailyFixtures.Today);

        var terms = Assert.Single(GetReviewSourcesUseCase.NewTerms([weekly]));

        Assert.Equal(1, terms.DayNumber);
        Assert.Equal(["cookie", "sessao"], terms.Terms);
    }
}
