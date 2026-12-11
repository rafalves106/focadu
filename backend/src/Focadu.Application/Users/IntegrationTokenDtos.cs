using Focadu.Domain.Users;

namespace Focadu.Application.Users;

/// <summary>Item da listagem: sem segredo e sem hash, so o prefixo pra reconhecer o token (Fase 121).</summary>
public record IntegrationTokenDto(
    Guid Id, string Name, string TokenPrefix, IReadOnlyList<string> Scopes,
    DateTime CreatedAtUtc, DateTime ExpiresAtUtc, DateTime? LastUsedAtUtc, DateTime? RevokedAtUtc, string Status)
{
    public static IntegrationTokenDto From(IntegrationToken token, DateTime now) => new(
        token.Id, token.Name, token.TokenPrefix, token.Scopes, token.CreatedAtUtc, token.ExpiresAtUtc,
        token.LastUsedAtUtc, token.RevokedAtUtc, token.IsRevoked ? "revogado" : token.IsExpired(now) ? "expirado" : "ativo");
}

/// <summary>Resposta da criacao: o unico momento em que o segredo (`Token`) existe em texto puro.</summary>
public record CreatedIntegrationTokenDto(IntegrationTokenDto Token, string Secret);

public record AuthenticatedIntegration(Guid UserId, Guid TokenId, IReadOnlyList<string> Scopes, bool EmailVerified);

public enum IntegrationAuthFailure { Invalid, AccountDisabled, EmailNotVerified }

public record IntegrationAuthResult(AuthenticatedIntegration? Principal, IntegrationAuthFailure? Failure)
{
    public static IntegrationAuthResult Ok(AuthenticatedIntegration principal) => new(principal, null);
    public static IntegrationAuthResult Fail(IntegrationAuthFailure failure) => new(null, failure);
}
