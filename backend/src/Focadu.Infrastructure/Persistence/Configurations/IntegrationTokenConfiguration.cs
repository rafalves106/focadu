using Focadu.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Focadu.Infrastructure.Persistence.Configurations;

public class IntegrationTokenConfiguration : IEntityTypeConfiguration<IntegrationToken>
{
    public void Configure(EntityTypeBuilder<IntegrationToken> builder)
    {
        builder.ToTable("IntegrationTokens");
        builder.HasKey(t => t.Id);

        builder.Property(t => t.UserId).IsRequired();
        builder.Property(t => t.Name).IsRequired().HasMaxLength(IntegrationToken.MaxNameLength);
        builder.Property(t => t.TokenPrefix).IsRequired().HasMaxLength(16);
        builder.Property(t => t.TokenHash).IsRequired().HasMaxLength(64); // SHA-256 em hex
        builder.Property(t => t.Scopes).IsRequired().HasColumnType("text[]"); // consultavel (ANY/&&) no Postgres
        builder.Property(t => t.CreatedAtUtc).IsRequired();
        builder.Property(t => t.ExpiresAtUtc).IsRequired();
        builder.Property(t => t.LastUsedAtUtc);
        builder.Property(t => t.LastUsedFromIp).HasMaxLength(64);
        builder.Property(t => t.RevokedAtUtc);
        builder.Property(t => t.CreatedFromIp).HasMaxLength(64);

        builder.HasIndex(t => t.TokenPrefix).IsUnique();
        builder.HasIndex(t => t.UserId);
    }
}
