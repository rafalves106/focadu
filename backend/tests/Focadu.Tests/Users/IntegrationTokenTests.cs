using Focadu.Application.Shared;
using Focadu.Domain.Exceptions;
using Focadu.Domain.Users;
using Xunit;

namespace Focadu.Tests.Users;

/// <summary>Fase 121: token de integracao, so leitura (dominio e gerador do segredo).</summary>
public class IntegrationTokenTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly DateTime Now = new(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc);

    private static IntegrationToken NewToken(IEnumerable<string>? scopes = null, int days = 90, string? name = "Muse - leitura") =>
        IntegrationToken.Create(UserId, name, "fcd_0a1b2c3d", "HASH", scopes ?? [IntegrationScopes.Today], Now, Now.AddDays(days), "1.2.3.4");

    [Fact]
    public void Create_KeepsOnlyDistinctScopes_AndTrimsTheName()
    {
        var token = NewToken([IntegrationScopes.Today, IntegrationScopes.Today, IntegrationScopes.Notes], name: "  Muse  ");

        Assert.Equal("Muse", token.Name);
        Assert.Equal([IntegrationScopes.Today, IntegrationScopes.Notes], token.Scopes);
        Assert.True(token.IsActive(Now));
    }

    [Theory]
    [InlineData("escrever:notas")]
    [InlineData("ler:admin-resumo")]
    [InlineData("")]
    public void Create_RejectsAnyScopeOutsideTheFourReadScopes(string scope) =>
        Assert.Equal("token_integracao_escopo_invalido",
            Assert.Throws<DomainException>(() => NewToken([IntegrationScopes.Today, scope])).Code);

    [Fact]
    public void Create_RequiresAtLeastOneScope() =>
        Assert.Equal("token_integracao_sem_escopo", Assert.Throws<DomainException>(() => NewToken([])).Code);

    [Fact]
    public void ScopeList_HasNoWriteScope() =>
        Assert.All(IntegrationScopes.All, scope => Assert.StartsWith("ler:", scope));

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public void Create_RequiresAName(string? name) =>
        Assert.Equal("token_integracao_sem_nome", Assert.Throws<DomainException>(() => NewToken(name: name)).Code);

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(366)]
    public void Create_RejectsExpirationOutsideTheWindow(int days) =>
        Assert.Equal("token_integracao_expiracao_invalida", Assert.Throws<DomainException>(() => NewToken(days: days)).Code);

    [Fact]
    public void ExpiredToken_IsNotActive_AtTheExpirationInstant()
    {
        var token = NewToken(days: 1);

        Assert.True(token.IsActive(Now.AddHours(23)));
        Assert.False(token.IsActive(Now.AddDays(1)));
    }

    [Fact]
    public void Revoke_TakesEffectAtOnce_AndKeepsTheFirstRevocationDate()
    {
        var token = NewToken();

        token.Revoke(Now.AddMinutes(1));
        token.Revoke(Now.AddHours(5));

        Assert.False(token.IsActive(Now.AddMinutes(1)));
        Assert.Equal(Now.AddMinutes(1), token.RevokedAtUtc);
    }

    [Fact]
    public void HasScope_OnlyForGrantedScopes()
    {
        var token = NewToken([IntegrationScopes.Today]);

        Assert.True(token.HasScope(IntegrationScopes.Today));
        Assert.False(token.HasScope(IntegrationScopes.Notes));
    }
}

public class IntegrationTokenGeneratorTests
{
    [Fact]
    public void Generate_ProducesDistinctTokens_WhosePrefixIsTheFirstTwoParts()
    {
        var (token, prefix) = IntegrationTokenGenerator.Generate();
        var (other, otherPrefix) = IntegrationTokenGenerator.Generate();

        Assert.NotEqual(token, other);
        Assert.NotEqual(prefix, otherPrefix);
        Assert.StartsWith(prefix + "_", token);
        Assert.Equal(prefix, IntegrationTokenGenerator.ExtractPrefix(token));
    }

    [Fact]
    public void Hash_IsNotTheTokenAndMatchesOnlyTheExactToken()
    {
        var (token, _) = IntegrationTokenGenerator.Generate();
        var hash = IntegrationTokenGenerator.Hash(token);

        Assert.DoesNotContain(token, hash);
        Assert.True(IntegrationTokenGenerator.Matches(token, hash));

        var altered = token[..^1] + (token[^1] == 'A' ? 'B' : 'A');
        Assert.False(IntegrationTokenGenerator.Matches(altered, hash));
    }

    [Fact]
    public void ExtractPrefix_AcceptsSecretsThatContainUnderscoresAndDashes()
    {
        // base64url usa "_" e "-": metade dos tokens reais tem "_" no segredo.
        var token = "fcd_0a1b2c3d_" + "ab_cd-ef_gh-ij_kl-mn_op-qr_st-uv_wx-yz_AB-CD";

        Assert.Equal("fcd_0a1b2c3d", IntegrationTokenGenerator.ExtractPrefix(token));
    }

    [Fact]
    public void Generate_EveryTokenIsRecognizedByItsOwnPrefix()
    {
        for (var i = 0; i < 500; i++)
        {
            var (token, prefix) = IntegrationTokenGenerator.Generate();
            Assert.Equal(prefix, IntegrationTokenGenerator.ExtractPrefix(token));
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.assinatura")] // formato de JWT de sessao
    [InlineData("fcd_0a1b2c3d")]
    [InlineData("fcd_0a1b_segredo-curto")]
    [InlineData("xyz_0a1b2c3d_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public void ExtractPrefix_RejectsAnythingThatIsNotAnIntegrationToken(string? bearer) =>
        Assert.Null(IntegrationTokenGenerator.ExtractPrefix(bearer));
}
