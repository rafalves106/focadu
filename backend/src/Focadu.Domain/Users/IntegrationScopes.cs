namespace Focadu.Domain.Users;

/// <summary>
/// Escopos do token de integracao (Fase 121). So leitura: nao existe escopo de escrita, e uma rota de integracao
/// exige um escopo especifico, nunca "qualquer token valido".
/// </summary>
public static class IntegrationScopes
{
    public const string Today = "ler:today";
    public const string Progress = "ler:progresso";
    public const string Notes = "ler:notas";
    public const string Gamification = "ler:gamificacao";

    public static readonly IReadOnlyList<string> All = [Today, Progress, Notes, Gamification];

    public static bool IsValid(string scope) => All.Contains(scope);
}
