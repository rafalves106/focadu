using System.Text.RegularExpressions;
using Focadu.Domain.Exceptions;

namespace Focadu.Domain.Courses;

/// <summary>
/// Fase 119: perfil do tutor de conversa de um curso (tutor da leitura, que fala e responde por voz). O motor e unico pra todos os
/// cursos; o que muda de um curso pro outro e este perfil, que vem do curso.json ("tutor") e e reaplicado a cada
/// passada do seed/importador. Valor imutavel: <see cref="Course.SetTutor"/> troca o perfil inteiro.
/// </summary>
/// <param name="Name">Nome do tutor mostrado na tela ("Foca", "Sam").</param>
/// <param name="Persona">Instrucao de comportamento do tutor (objetivo, tom, regras de correcao). Entra no prompt de sistema.</param>
/// <param name="Language">Idioma em que o tutor conversa (BCP-47, ex.: "pt-BR", "en-US"). Tambem escolhe o reconhecimento de voz.</param>
/// <param name="VoiceLanguage">Idioma da voz sintetizada; ausente = o mesmo de <paramref name="Language"/>.</param>
/// <param name="AccentColor">Cor do tutor (#RRGGBB); ausente = a cor padrao do front (o front ainda nao a usa).</param>
/// <param name="Greeting">Primeira fala do tutor ao abrir o painel; ausente = o front usa uma saudacao padrao.</param>
public sealed record TutorProfile(
    string Name, string Persona, string Language, string? VoiceLanguage = null, string? AccentColor = null, string? Greeting = null)
{
    public const int MaxNameLength = 40;
    public const int MaxPersonaLength = 2000;
    public const int MaxGreetingLength = 300;

    private static readonly Regex LanguagePattern = new(@"^[a-z]{2,3}-[A-Z]{2}$", RegexOptions.Compiled);
    private static readonly Regex ColorPattern = new(@"^#[0-9A-Fa-f]{6}$", RegexOptions.Compiled);

    /// <summary>Valida e normaliza (espacos aparados, opcionais vazios viram nulo). Lanca <see cref="DomainException"/> no primeiro problema.</summary>
    public static TutorProfile Create(
        string? name, string? persona, string? language, string? voiceLanguage = null, string? accentColor = null, string? greeting = null)
    {
        var trimmedName = Required(name, "nome", MaxNameLength);
        var trimmedPersona = Required(persona, "persona", MaxPersonaLength);
        var lang = Required(language, "idioma", 10);
        if (!LanguagePattern.IsMatch(lang))
            throw new DomainException($"Tutor: idioma \"{lang}\" invalido (use o formato pt-BR, en-US).", "tutor_invalido");

        var voice = Optional(voiceLanguage, 10);
        if (voice is not null && !LanguagePattern.IsMatch(voice))
            throw new DomainException($"Tutor: idioma da voz \"{voice}\" invalido (use o formato pt-BR, en-US).", "tutor_invalido");

        var color = Optional(accentColor, 7);
        if (color is not null && !ColorPattern.IsMatch(color))
            throw new DomainException($"Tutor: cor \"{color}\" invalida (use #RRGGBB).", "tutor_invalido");

        var greet = Optional(greeting, MaxGreetingLength);
        return new TutorProfile(trimmedName, trimmedPersona, lang, voice, color, greet);
    }

    private static string Required(string? value, string field, int max)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new DomainException($"Tutor: {field} e obrigatorio.", "tutor_invalido");
        if (trimmed.Length > max)
            throw new DomainException($"Tutor: {field} passa de {max} caracteres.", "tutor_invalido");
        return trimmed;
    }

    private static string? Optional(string? value, int max)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        if (trimmed.Length > max)
            throw new DomainException($"Tutor: valor passa de {max} caracteres.", "tutor_invalido");
        return trimmed;
    }
}
