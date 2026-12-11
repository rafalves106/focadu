using Focadu.Domain.Repositories;
using Focadu.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Focadu.Infrastructure.Persistence.Repositories;

public class IntegrationTokenRepository : IIntegrationTokenRepository
{
    private readonly FocaduDbContext _context;

    public IntegrationTokenRepository(FocaduDbContext context)
    {
        _context = context;
    }

    public async Task<IntegrationToken?> GetByPrefixAsync(string tokenPrefix, CancellationToken cancellationToken = default) =>
        await _context.IntegrationTokens.AsNoTracking().FirstOrDefaultAsync(t => t.TokenPrefix == tokenPrefix, cancellationToken);

    public async Task<IntegrationToken?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        await _context.IntegrationTokens.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public async Task<IReadOnlyList<IntegrationToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await _context.IntegrationTokens.AsNoTracking().Where(t => t.UserId == userId).OrderByDescending(t => t.CreatedAtUtc).ToListAsync(cancellationToken);

    public async Task<int> CountActiveAsync(Guid userId, DateTime now, CancellationToken cancellationToken = default) =>
        await _context.IntegrationTokens.CountAsync(t => t.UserId == userId && t.RevokedAtUtc == null && t.ExpiresAtUtc > now, cancellationToken);

    public async Task AddAsync(IntegrationToken token, CancellationToken cancellationToken = default) =>
        await _context.IntegrationTokens.AddAsync(token, cancellationToken);

    public async Task TouchAsync(Guid id, DateTime now, string? ip, TimeSpan minInterval, CancellationToken cancellationToken = default)
    {
        var threshold = now - minInterval;
        await _context.IntegrationTokens
            .Where(t => t.Id == id && (t.LastUsedAtUtc == null || t.LastUsedAtUtc < threshold))
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.LastUsedAtUtc, now).SetProperty(t => t.LastUsedFromIp, ip), cancellationToken);
    }
}
