namespace Focadu.Domain.Courses;

/// <summary>
/// Fase 111: como o aluno estuda o curso. <see cref="Daily"/> (padrao, todo curso ate aqui): 1 Daily por dia.
/// <see cref="Sessions"/> (molde D, ex.: wstg): ate <see cref="Course.SessionsPerDay"/> sessoes por dia, cada uma uma
/// Daily, com a sala da sessao entre elas (ver <see cref="Weeklies.SessionRules"/>). Vem do curso.json ("formato").
/// </summary>
public enum StudyFormat
{
    Daily,
    Sessions,
    /// <summary>Curso de aulas soltas (ex.: Termos do Estagio): sem ordem, sem cota por dia e sem exigir terminar uma pra abrir outra. Vem do curso.json ("formato": "aulas").</summary>
    Lessons,
}
