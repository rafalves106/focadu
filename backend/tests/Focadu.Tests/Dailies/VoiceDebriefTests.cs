using Focadu.Application.Dailies;
using Focadu.Application.Exceptions;
using Focadu.Application.Ports;
using Focadu.Domain.Enums;
using Focadu.Infrastructure.Services;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Dailies;

/// <summary>Plano de curadoria (02/10/2026): devolutiva da conversa por voz = resposta correta (da curadoria) + pontos a melhorar (da IA).</summary>
public class VoiceDebriefTests
{
    [Fact]
    public void Response_KeepsTheCorrectAnswerAndTheImprovementPoints()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var content = weekly.Template.AddCuratedContent(CuratedContentType.Reading, "Bloco", bodyText: "texto");
        var voice = template.AddActivity(ActivityType.VoiceSummary, 0, AnswerMode.FreeText, "Pergunta?", content.Id);
        voice.ConfigureVoiceQuestion("A resposta correta.", "Pense no cookie.", isFinal: false, topics: null);
        var daily = weekly.AddDaily(template, DailyFixtures.Today);
        daily.Start();

        var response = daily.SubmitActivityResponse(
            voice.Id, 90, "transcricao", null, null, "faltou o servidor",
            correctAnswer: "A resposta correta.", improvementPoints: "faltou o servidor");

        Assert.Equal("A resposta correta.", response.CorrectAnswer);
        Assert.Equal("faltou o servidor", response.ImprovementPoints);
        var dto = Assert.Single(DailyStateMapper.ToDto(daily, DailyAccessMode.Start).Activities).Responses.Single();
        Assert.Equal("A resposta correta.", dto.CorrectAnswer);
        Assert.Equal("faltou o servidor", dto.ImprovementPoints);
    }

    [Fact]
    public void ActivityDto_ShowsTheHintAndTopicsButNeverTheReferenceAnswer()
    {
        var weekly = DailyFixtures.NewWeekly();
        var template = weekly.Template.AddDailyTemplate(1);
        var content = weekly.Template.AddCuratedContent(CuratedContentType.Reading, "Bloco", bodyText: "texto");
        var voice = template.AddActivity(ActivityType.VoiceSummary, 0, AnswerMode.FreeText, "Explique o dia.", content.Id);
        voice.ConfigureVoiceQuestion("Resumo secreto do dia.", "Pense nos tres topicos.", isFinal: true, topics: ["a", "b", "c"]);
        voice.SetTarget("t2");
        var daily = weekly.AddDaily(template, DailyFixtures.Today);

        var dto = Assert.Single(DailyStateMapper.ToDto(daily, DailyAccessMode.Start).Activities);

        Assert.Equal("Pense nos tres topicos.", dto.Hint);
        Assert.True(dto.IsFinalQuestion);
        Assert.Equal(["a", "b", "c"], dto.Topics);
        Assert.Equal("t2", dto.Target);
        Assert.DoesNotContain("Resumo secreto", System.Text.Json.JsonSerializer.Serialize(dto));
    }

    [Fact]
    public void ParseDebrief_CombinesBothScores_JoinsBothPoints_AndNeverInventsOne()
    {
        var (score, points) = GroqContentEvaluationService.ParseDebrief(
            """{"contentScore": 100, "communicationScore": 60, "improvementPoints": "Faltou citar o servidor.", "communicationPoints": "Muito 'né'."}""");
        Assert.Equal(94, score);
        Assert.Equal("Faltou citar o servidor.\nNa fala: Muito 'né'.", points);

        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief("""{"score": 80, "improvementPoints": "x"}"""));
        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief(
            """{"contentScore": 80, "communicationScore": 70, "improvementPoints": "x"}"""));
        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief(
            """{"contentScore": 180, "communicationScore": 70, "improvementPoints": "x", "communicationPoints": "y"}"""));
        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief(
            """{"contentScore": 80, "communicationScore": -1, "improvementPoints": "x", "communicationPoints": "y"}"""));
        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief("nao e json"));
        Assert.Throws<ExternalServiceException>(() => GroqContentEvaluationService.ParseDebrief(null));
    }

    [Theory]
    [InlineData(90, 40, 83)] // conteudo certo e completo passa do minimo mesmo com a fala ruim
    [InlineData(85, 40, 78)] // conteudo com imprecisao e fala ruim nao passa
    [InlineData(70, 100, 75)] // fala perfeita nao salva conteudo parcial
    [InlineData(100, 100, 100)]
    [InlineData(0, 0, 0)]
    public void VoiceScore_WeighsContent85AndCommunication15(int content, int communication, int expected) =>
        Assert.Equal(expected, GroqContentEvaluationService.VoiceScore(content, communication));

    [Fact]
    public void DebriefPrompts_GradeIdeasNotWording_AskForTheQuestionOnly_AndKeepCommunication()
    {
        var system = GroqContentEvaluationService.DebriefSystemPrompt("Linux");
        Assert.Contains("da Focadu (curso Linux)", system);
        Assert.Contains("em português", system);
        Assert.Contains("vícios de linguagem", system);
        Assert.Contains("gabarito de IDEIAS", system);
        Assert.Contains("separe da referência só as ideias que respondem à pergunta", system);
        Assert.Contains("\"communicationScore\"", system);
        Assert.DoesNotContain("{plataforma}", system);

        var user = GroqContentEvaluationService.BuildDebriefUserPrompt(
            new ContentEvaluationRequest("RESPOSTA-CERTA", "RESPOSTA-DO-ALUNO", "PERGUNTA-FEITA", Debrief: true), "RESPOSTA-DO-ALUNO");
        Assert.Contains("PERGUNTA-FEITA", user);
        Assert.Contains("RESPOSTA-CERTA", user);
        Assert.Contains("RESPOSTA-DO-ALUNO", user);
        Assert.DoesNotContain("transcrição bruta", user);

        var revised = GroqContentEvaluationService.BuildDebriefUserPrompt(
            new ContentEvaluationRequest("R", "é, tipo, o P3", "P", Debrief: true), "o P3");
        Assert.Contains("é, tipo, o P3", revised);
        Assert.Contains("Para a nota de comunicação, use a transcrição bruta", revised);
    }

    [Fact]
    public void TypedDebriefPrompts_TreatTheAnswerAsWriting_NotSpeech()
    {
        var system = GroqContentEvaluationService.DebriefSystemPrompt("Linux", typed: true);
        Assert.Contains("por escrito", system);
        Assert.Contains("TEXTO DIGITADO", system);
        Assert.Contains("não cobre vícios de fala", system);
        Assert.Contains("é só sobre a escrita", system);
        Assert.Contains("gabarito de IDEIAS", system); // o rigor do conteudo e o mesmo
        Assert.DoesNotContain("respondeu em voz", system);
        Assert.DoesNotContain("na transcrição bruta", system);
        Assert.DoesNotContain("{", system.Replace("{\"contentScore\"", string.Empty));

        // a resposta falada nao muda
        var spoken = GroqContentEvaluationService.DebriefSystemPrompt("Linux", typed: false);
        Assert.Equal(GroqContentEvaluationService.DebriefSystemPrompt("Linux"), spoken);
        Assert.Contains("respondeu em voz", spoken);
        Assert.Contains("na transcrição bruta", spoken);

        var user = GroqContentEvaluationService.BuildDebriefUserPrompt(
            new ContentEvaluationRequest("CERTA", "TEXTO-DIGITADO", "PERGUNTA", Debrief: true, Typed: true), "TEXTO-DIGITADO");
        Assert.Contains("Resposta escrita do aluno", user);
        Assert.DoesNotContain("transcrita", user);
    }

    [Fact]
    public void ParseDebrief_LabelsCommunicationLineBySource()
    {
        const string json = """{"contentScore": 90, "communicationScore": 80, "improvementPoints": "Ok.", "communicationPoints": "Frase longa."}""";
        Assert.Equal("Ok.\nNa fala: Frase longa.", GroqContentEvaluationService.ParseDebrief(json).ImprovementPoints);
        Assert.Equal("Ok.\nNa escrita: Frase longa.", GroqContentEvaluationService.ParseDebrief(json, typed: true).ImprovementPoints);
    }

    [Fact]
    public void TypedGradingPrompts_DoNotAskForSpeechTraits()
    {
        Assert.Contains("resumo escrito pelo aluno", GroqContentEvaluationService.GradingSystemPrompt("Linux", typed: true));
        Assert.Contains("resumo falado pelo aluno", GroqContentEvaluationService.GradingSystemPrompt("Linux"));
    }
}
