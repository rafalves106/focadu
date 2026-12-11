using Focadu.Application.Exceptions;
using Focadu.Application.Shared;
using Focadu.Domain.Exceptions;
using Focadu.Domain.Repositories;
using Focadu.Domain.Users;

namespace Focadu.Application.Users;

/// <summary>
/// Gestao do token de integracao pelo proprio aluno (Fase 121): criar (o segredo so sai aqui, uma vez), listar e revogar.
/// Sempre filtrado pelo dono; um token de outro usuario e "nao encontrado".
/// </summary>
public class IntegrationTokenManagementUseCase
{
    public const int DefaultLifetimeDays = 90;
    public const int MaxActiveTokens = 10;

    private readonly IIntegrationTokenRepository _tokens;
    private readonly IUnitOfWork _unitOfWork;

    public IntegrationTokenManagementUseCase(IIntegrationTokenRepository tokens, IUnitOfWork unitOfWork)
    {
        _tokens = tokens;
        _unitOfWork = unitOfWork;
    }

    public async Task<CreatedIntegrationTokenDto> CreateAsync(
        Guid userId, string? name, IEnumerable<string>? scopes, int? expiresInDays, string? ip, DateTime now, CancellationToken ct = default)
    {
        var days = expiresInDays ?? DefaultLifetimeDays;
        if (days < 1 || days > IntegrationToken.MaxLifetimeDays)
            throw new DomainException($"A validade do token vai de 1 a {IntegrationToken.MaxLifetimeDays} dias.", "token_integracao_expiracao_invalida");
        if (await _tokens.CountActiveAsync(userId, now, ct) >= MaxActiveTokens)
            throw new DomainException($"Voce ja tem {MaxActiveTokens} tokens ativos. Revogue algum antes de criar outro.", "token_integracao_limite");

        var (secret, prefix) = IntegrationTokenGenerator.Generate();
        var token = IntegrationToken.Create(userId, name, prefix, IntegrationTokenGenerator.Hash(secret), scopes, now, now.AddDays(days), ip);

        await _tokens.AddAsync(token, ct);
        await _unitOfWork.SaveChangesAsync(ct);
        return new CreatedIntegrationTokenDto(IntegrationTokenDto.From(token, now), secret);
    }

    public async Task<IReadOnlyList<IntegrationTokenDto>> ListAsync(Guid userId, DateTime now, CancellationToken ct = default) =>
        (await _tokens.ListByUserAsync(userId, ct)).Select(t => IntegrationTokenDto.From(t, now)).ToList();

    public async Task RevokeAsync(Guid userId, Guid tokenId, DateTime now, CancellationToken ct = default)
    {
        var token = await _tokens.GetByIdAsync(tokenId, ct);
        if (token is null || token.UserId != userId)
            throw new NotFoundException("token_integracao_nao_encontrado", "Token de integracao nao encontrado.");

        token.Revoke(now);
        await _unitOfWork.SaveChangesAsync(ct);
    }
}

/// <summary>
/// Valida um token de integracao recebido em `Authorization: Bearer` (Fase 121). Acha pelo prefixo, confere o hash em
/// tempo constante, exige token nao revogado nem expirado e as mesmas travas da sessao: conta desativada perde o acesso
/// na hora e e-mail nao verificado continua restrito (quando a confirmacao esta ligada). Qualquer falha de formato,
/// prefixo, hash, expiracao ou revogacao e a mesma resposta ("invalido"): nada diz qual parte errou.
/// </summary>
public class IntegrationTokenAuthenticator
{
    private static readonly TimeSpan TouchInterval = TimeSpan.FromMinutes(5);

    private readonly IIntegrationTokenRepository _tokens;
    private readonly IUserRepository _users;
    private readonly SignupOptions _signup;

    public IntegrationTokenAuthenticator(IIntegrationTokenRepository tokens, IUserRepository users, SignupOptions signup)
    {
        _tokens = tokens;
        _users = users;
        _signup = signup;
    }

    public async Task<IntegrationAuthResult> AuthenticateAsync(string? bearer, string? ip, DateTime now, CancellationToken ct = default)
    {
        var prefix = IntegrationTokenGenerator.ExtractPrefix(bearer);
        if (prefix is null) return IntegrationAuthResult.Fail(IntegrationAuthFailure.Invalid);

        var token = await _tokens.GetByPrefixAsync(prefix, ct);
        if (token is null || !IntegrationTokenGenerator.Matches(bearer!, token.TokenHash) || !token.IsActive(now))
            return IntegrationAuthResult.Fail(IntegrationAuthFailure.Invalid);

        var user = await _users.GetByIdAsync(token.UserId, ct);
        if (user is null) return IntegrationAuthResult.Fail(IntegrationAuthFailure.Invalid);
        if (user.IsDisabled) return IntegrationAuthResult.Fail(IntegrationAuthFailure.AccountDisabled);

        var verified = user.EmailVerifiedAt is not null;
        if (_signup.EmailVerification && !verified) return IntegrationAuthResult.Fail(IntegrationAuthFailure.EmailNotVerified);

        await _tokens.TouchAsync(token.Id, now, ip, TouchInterval, ct);
        return IntegrationAuthResult.Ok(new AuthenticatedIntegration(user.Id, token.Id, token.Scopes, verified));
    }
}
