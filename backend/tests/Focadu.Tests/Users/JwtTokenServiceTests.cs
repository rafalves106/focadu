using System.IdentityModel.Tokens.Jwt;
using Focadu.Domain.Users;
using Focadu.Infrastructure.Services;

namespace Focadu.Tests.Users;

/// <summary>Fase 128: login de 30 dias, renovado com o uso.</summary>
public class JwtTokenServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 29, 12, 0, 0, TimeSpan.Zero);

    private static string Exp(double daysLeft) => Now.AddDays(daysLeft).ToUnixTimeSeconds().ToString();

    [Theory]
    [InlineData(30, false)]   // acabou de entrar
    [InlineData(29.5, false)]
    [InlineData(28.9, true)]  // mais de 1 dia de uso
    [InlineData(6, true)]     // token antigo, de 7 dias
    public void ShouldRenew_OlhaQuantoFalta(double daysLeft, bool expected) =>
        Assert.Equal(expected, JwtTokenService.ShouldRenew(Exp(daysLeft), Now));

    [Theory]
    [InlineData(null)]
    [InlineData("x")]
    public void ShouldRenew_SemValidadeLegivel_Renova(string? exp) => Assert.True(JwtTokenService.ShouldRenew(exp, Now));

    [Fact]
    public void GenerateToken_Vale30Dias()
    {
        var service = new JwtTokenService(new JwtOptions(new string('k', 40)));
        var token = new JwtSecurityTokenHandler().ReadJwtToken(service.GenerateToken(User.Create("ana@teste.com", "hash", "Ana")));

        Assert.InRange((token.ValidTo - DateTime.UtcNow).TotalDays, 29.9, 30.01);
        Assert.False(JwtTokenService.ShouldRenew(token.Claims.First(c => c.Type == "exp").Value, DateTimeOffset.UtcNow));
    }
}
