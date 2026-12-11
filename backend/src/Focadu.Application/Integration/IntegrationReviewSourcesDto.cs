using Focadu.Domain.Enums;

namespace Focadu.Application.Integration;

/// <summary>
/// Fase 123: fontes de revisao espacada que o agente externo (Muse) enxerga. Lista branca, como o IntegrationTodayDto:
/// so o que o aluno ja viu dentro do app. Nunca leva gabarito de atividade nao respondida, opcao correta, enunciado,
/// codigo/solucao de passo nem a transcricao ou o codigo do aluno. Campo novo no dominio nao vaza pra ca sem alguem incluir.
/// </summary>
public record IntegrationReviewSourcesDto(
    Guid CourseId,
    IReadOnlyList<ReviewNoteDto> Notes,
    IReadOnlyList<ReviewWeakResponseDto> WeakResponses,
    IReadOnlyList<ReviewNewTermsDto> NewTerms,
    IReadOnlyList<ReviewNotesReviewDto> NotesReviews);

public record ReviewNoteDto(
    Guid Id, Guid? DailyId, Guid? WeeklyProjectId, int WeekNumber, int? DayNumber, DateOnly Date,
    string Content, IReadOnlyCollection<string> Tags, DateTime CreatedAt, DateTime UpdatedAt);

/// <param name="Target">Alvo de aprendizagem da atividade (id do alvo, ex. "t1").</param>
/// <param name="TargetText">Texto do alvo (objetivo de aprendizagem do dia, ja mostrado ao aluno); nulo se o dia nao o declara.</param>
/// <param name="AiFeedback">Feedback gerado pelo servidor que o aluno viu: so voz e passo de codigo (nos outros tipos o texto vem do cliente e nao sai).</param>
/// <param name="CorrectAnswer">So na devolutiva de voz ja corrigida: o aluno a viu na tela.</param>
/// <param name="CountsAsMistake">False no passo de codigo, no ordenar linhas, no Prever e na aposta: errar ali nao e erro do dia, so tentativa.</param>
/// <param name="PassedLater">Uma tentativa posterior da mesma atividade passou (>= 80): o aluno ja recuperou este ponto.</param>
/// <param name="IsReplay">Resposta dada depois da 1a conclusao do dia (sem penalidade).</param>
public record ReviewWeakResponseDto(
    Guid DailyId, int DayNumber, int WeekNumber, bool IsReinforcement, ActivityType ActivityType, int ActivityOrder, string? Target, string? TargetText,
    int Score, int AttemptNumber, DateTime AnsweredAtUtc, string? AiFeedback, string? ImprovementPoints, string? CorrectAnswer, bool IsReplay, bool PassedLater, bool CountsAsMistake);

public record ReviewNewTermsDto(Guid DailyId, int DayNumber, int WeekNumber, string? Title, IReadOnlyList<string> Terms);

/// <summary>So a data e o dia da revisao do caderninho; o texto da revisao nao sai.</summary>
public record ReviewNotesReviewDto(Guid DailyId, int DayNumber, int WeekNumber, DateTime ReviewedAtUtc);
