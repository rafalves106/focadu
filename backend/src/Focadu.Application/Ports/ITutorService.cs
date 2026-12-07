using Focadu.Domain.Courses;

namespace Focadu.Application.Ports;

/// <summary>
/// Fase 119: port da conversa com o tutor 3D do curso. Port a parte do StudyAssistant: la e duvida pontual e curta
/// durante a sessao; aqui e conversa falada, em turnos, com persona e idioma proprios de cada curso (TutorProfile).
/// Nunca lanca por resposta "ruim" - so ExternalServiceException quando o provedor falha de fato.
/// </summary>
public interface ITutorService
{
    Task<string> ReplyAsync(TutorRequest request, CancellationToken cancellationToken = default);
}

/// <summary>`Message` e a fala do aluno (ja transcrita), `History` as ultimas trocas (ja clampadas), `CourseContext` o que o aluno estuda agora (opcional).</summary>
public record TutorRequest(
    string CourseName,
    TutorProfile Profile,
    string Message,
    IReadOnlyList<StudyAssistantChatTurn> History,
    string? CourseContext = null);
