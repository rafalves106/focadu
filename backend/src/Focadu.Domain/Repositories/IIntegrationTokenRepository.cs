using Focadu.Domain.Users;

namespace Focadu.Domain.Repositories;

/// <summary>Port de persistencia para IntegrationToken (Fase 121).</summary>
public interface IIntegrationTokenRepository
{
    Task<IntegrationToken?> GetByPrefixAsync(string tokenPrefix, CancellationToken cancellationToken = default);

    Task<IntegrationToken?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Todos os tokens do usuario (ativos, expirados e revogados), mais novo primeiro.</summary>
    Task<IReadOnlyList<IntegrationToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<int> CountActiveAsync(Guid userId, DateTime now, CancellationToken cancellationToken = default);

    Task AddAsync(IntegrationToken token, CancellationToken cancellationToken = default);

    /// <summary>Marca o ultimo uso so se passou mais de `minInterval` desde o anterior, pra autenticar nao virar uma escrita por chamada.</summary>
    Task TouchAsync(Guid id, DateTime now, string? ip, TimeSpan minInterval, CancellationToken cancellationToken = default);
}
