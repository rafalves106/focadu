using Focadu.Application.Ports;
using Focadu.Application.Seed;
using Focadu.Domain.Courses;
using Focadu.Domain.Exceptions;
using Focadu.Infrastructure.Services;
using Xunit;

namespace Focadu.Tests.Tutor;

/// <summary>Fase 119: perfil do tutor por curso - validacao do valor, troca no Course, leitura do curso.json e o prompt (so a parte pura; a chamada ao Groq se verifica ao vivo).</summary>
public class TutorProfileTests
{
    [Fact]
    public void Create_Valid_TrimsAndKeepsOptionalsNull()
    {
        var profile = TutorProfile.Create("  Sam ", " Conversation partner. ", "en-US");

        Assert.Equal("Sam", profile.Name);
        Assert.Equal("Conversation partner.", profile.Persona);
        Assert.Equal("en-US", profile.Language);
        Assert.Null(profile.VoiceLanguage);
        Assert.Null(profile.AccentColor);
        Assert.Null(profile.Greeting);
    }

    [Fact]
    public void Create_BlankOptionals_BecomeNull()
    {
        var profile = TutorProfile.Create("Foca", "Mentor.", "pt-BR", "  ", "", " ");

        Assert.Null(profile.VoiceLanguage);
        Assert.Null(profile.AccentColor);
        Assert.Null(profile.Greeting);
    }

    [Theory]
    [InlineData(null, "p", "pt-BR")]
    [InlineData("  ", "p", "pt-BR")]
    [InlineData("n", null, "pt-BR")]
    [InlineData("n", "p", null)]
    [InlineData("n", "p", "portugues")]
    [InlineData("n", "p", "pt_BR")]
    [InlineData("n", "p", "PT-br")]
    public void Create_MissingOrInvalidRequired_Throws(string? name, string? persona, string? language)
    {
        var ex = Assert.Throws<DomainException>(() => TutorProfile.Create(name, persona, language));
        Assert.Equal("tutor_invalido", ex.Code);
    }

    [Theory]
    [InlineData("azul")]
    [InlineData("#12345")]
    [InlineData("#GGGGGG")]
    public void Create_InvalidColor_Throws(string color) =>
        Assert.Throws<DomainException>(() => TutorProfile.Create("n", "p", "pt-BR", accentColor: color));

    [Fact]
    public void Create_PersonaOverLimit_Throws() =>
        Assert.Throws<DomainException>(() => TutorProfile.Create("n", new string('a', TutorProfile.MaxPersonaLength + 1), "pt-BR"));

    [Fact]
    public void Course_SetTutor_ReportsChangeOnlyWhenDifferent()
    {
        var course = new Course("Ingles");
        var profile = TutorProfile.Create("Sam", "Persona.", "en-US");

        Assert.Null(course.Tutor);
        Assert.True(course.SetTutor(profile));
        Assert.False(course.SetTutor(TutorProfile.Create("Sam", "Persona.", "en-US")));
        Assert.Equal(profile, course.Tutor);
        Assert.True(course.SetTutor(null));
        Assert.Null(course.Tutor);
        Assert.False(course.SetTutor(null));
    }

    [Fact]
    public void Manifest_WithTutor_ParsesAndApplies()
    {
        var manifest = CuratedCourseImporter.ParseManifest("""
            { "Name": "Ingles", "Description": "d", "PracticeLanguage": "Bash", "Published": false, "Modules": [],
              "tutor": { "nome": "Sam", "persona": "Fale so em ingles.", "idioma": "en-US", "idiomaDaVoz": "en-GB", "cor": "#FF8800", "saudacao": "Hi!" } }
            """);
        var course = new Course("Ingles");

        Assert.True(CuratedCourseImporter.ApplyTutor(course, manifest));
        Assert.Equal(new TutorProfile("Sam", "Fale so em ingles.", "en-US", "en-GB", "#FF8800", "Hi!"), course.Tutor);
        Assert.False(CuratedCourseImporter.ApplyTutor(course, manifest));
    }

    [Fact]
    public void Manifest_WithoutTutor_RemovesExistingTutor()
    {
        var manifest = CuratedCourseImporter.ParseManifest("""{ "Name": "X", "Description": "d", "PracticeLanguage": "Bash", "Published": false, "Modules": [] }""");
        var course = new Course("X");
        course.SetTutor(TutorProfile.Create("Foca", "Persona.", "pt-BR"));

        Assert.True(CuratedCourseImporter.ApplyTutor(course, manifest));
        Assert.Null(course.Tutor);
    }

    [Fact]
    public void Manifest_WithIncompleteTutor_Throws()
    {
        var manifest = CuratedCourseImporter.ParseManifest("""{ "Name": "X", "Description": "d", "PracticeLanguage": "Bash", "Published": false, "Modules": [], "tutor": { "nome": "Sam" } }""");

        Assert.Throws<DomainException>(() => CuratedCourseImporter.ApplyTutor(new Course("X"), manifest));
    }

    [Fact]
    public void SystemPrompt_CarriesNameCourseLanguageAndPersona()
    {
        var request = new TutorRequest("Ingles Avancado", TutorProfile.Create("Sam", "Foque em fluencia.", "en-US"), "Hi", []);

        var prompt = GroqTutorService.BuildSystemPrompt(request);

        Assert.Contains("Sam", prompt);
        Assert.Contains("Ingles Avancado", prompt);
        Assert.Contains("en-US", prompt);
        Assert.Contains("Foque em fluencia.", prompt);
        Assert.DoesNotContain("{", prompt);
    }
}
