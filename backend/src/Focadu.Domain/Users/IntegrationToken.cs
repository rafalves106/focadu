using Focadu.Domain.Common;
using Focadu.Domain.Exceptions;

namespace Focadu.Domain.Users;

/// <summary>
/// Token pessoal de integracao (Fase 121): porta de entrada de maquina (agente externo) por usuario, aceita via
/// `Authorization: Bearer`, so leitura, com expiracao obrigatoria e revogacao imediata. Persiste so o hash do segredo
/// (ver IntegrationTokenGenerator na Application) e um prefixo curto, nao secreto, que o aluno reconhece na tela.
/// Nunca guarda o token em texto puro nem registra o token em uso: a auditoria e o ultimo uso (quando e de qual IP).
/// </summary>
public class IntegrationToken : Entity
{
    public const int MaxNameLength = 60;
    public const int MaxLifetimeDays = 365;

    public Guid UserId { get; private set; }
    public string Name { get; private set; }
    public string TokenPrefix { get; private set; }
    public string TokenHash { get; private set; }
    public string[] Scopes { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime ExpiresAtUtc { get; private set; }
    public DateTime? LastUsedAtUtc { get; private set; }
    public string? LastUsedFromIp { get; private set; }
    public DateTime? RevokedAtUtc { get; private set; }
    public string? CreatedFromIp { get; private set; }

    private IntegrationToken()
    {
        Name = string.Empty;
        TokenPrefix = string.Empty;
        TokenHash = string.Empty;
        Scopes = [];
    }

    private IntegrationToken(Guid userId, string name, string tokenPrefix, string tokenHash, string[] scopes, DateTime now, DateTime expiresAtUtc, string? createdFromIp)
    {
        UserId = userId;
        Name = name;
        TokenPrefix = tokenPrefix;
        TokenHash = tokenHash;
        Scopes = scopes;
        CreatedAtUtc = now;
        ExpiresAtUtc = expiresAtUtc;
        CreatedFromIp = createdFromIp;
    }

    public static IntegrationToken Create(
        Guid userId, string? name, string tokenPrefix, string tokenHash, IEnumerable<string>? scopes, DateTime now, DateTime expiresAtUtc, string? createdFromIp)
    {
        if (userId == Guid.Empty)
            throw new DomainException("Usuario do token e obrigatorio.", "token_integracao_invalido");
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("De um nome ao token, para reconhecer depois onde ele esta em uso.", "token_integracao_sem_nome");
        var trimmed = name.Trim();
        if (trimmed.Length > MaxNameLength)
            throw new DomainException($"O nome do token tem no maximo {MaxNameLength} caracteres.", "token_integracao_nome_longo");
        if (string.IsNullOrWhiteSpace(tokenPrefix) || string.IsNullOrWhiteSpace(tokenHash))
            throw new DomainException("Prefixo e hash do token sao obrigatorios.", "token_integracao_invalido");

        var distinct = (scopes ?? []).Distinct().ToArray();
        if (distinct.Length == 0)
            throw new DomainException("Escolha ao menos um escopo para o token.", "token_integracao_sem_escopo");
        if (distinct.FirstOrDefault(s => !IntegrationScopes.IsValid(s)) is { } unknown)
            throw new DomainException($"Escopo desconhecido: {unknown}.", "token_integracao_escopo_invalido");

        if (expiresAtUtc <= now)
            throw new DomainException("A expiracao do token precisa ser no futuro.", "token_integracao_expiracao_invalida");
        if (expiresAtUtc > now.AddDays(MaxLifetimeDays))
            throw new DomainException($"O token vale no maximo {MaxLifetimeDays} dias.", "token_integracao_expiracao_invalida");

        return new IntegrationToken(userId, trimmed, tokenPrefix, tokenHash, distinct, now, expiresAtUtc, createdFromIp);
    }

    public bool IsRevoked => RevokedAtUtc is not null;

    public bool IsExpired(DateTime now) => now >= ExpiresAtUtc;

    /// <summary>Ativo = nao revogado e nao expirado; so um token ativo autentica.</summary>
    public bool IsActive(DateTime now) => !IsRevoked && !IsExpired(now);

    public bool HasScope(string scope) => Scopes.Contains(scope);

    /// <summary>Revoga na hora (a proxima chamada ja falha). Idempotente: revogar de novo mantem a data original.</summary>
    public void Revoke(DateTime now) => RevokedAtUtc ??= now;
}
