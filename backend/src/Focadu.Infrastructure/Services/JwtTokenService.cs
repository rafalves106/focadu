using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Focadu.Application.Ports;
using Focadu.Domain.Users;
using Microsoft.IdentityModel.Tokens;

namespace Focadu.Infrastructure.Services;

/// <summary>
/// Adapter de IJwtTokenService via System.IdentityModel.Tokens.Jwt (Fase 12). So gera o token - a
/// validacao de um token recebido e feita pelo proprio middleware JwtBearer do ASP.NET Core
/// (Program.cs, configurado com a mesma SecretKey), nunca por este servico.
/// </summary>
public class JwtTokenService : IJwtTokenService
{
    public const string EmailVerifiedClaim = "email_verified";

    /// <summary>Fase 128: validade do login (token e cookie). Renovado com o uso, entao so cai depois de 30 dias sem abrir o app.</summary>
    public static readonly TimeSpan Expiration = TimeSpan.FromDays(30);

    /// <summary>Token com mais de 1 dia de uso ganha outro inteiro (GET /auth/me). Sem a data de validade, renova.</summary>
    public static bool ShouldRenew(string? expClaim, DateTimeOffset now) =>
        !long.TryParse(expClaim, out var seconds) || DateTimeOffset.FromUnixTimeSeconds(seconds) - now < Expiration - TimeSpan.FromDays(1);

    private readonly JwtOptions _options;

    public JwtTokenService(JwtOptions options)
    {
        _options = options;
    }

    public string GenerateToken(User user)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            // Fase 93: com Signup:EmailVerification ligada, a politica padrao da Api exige "true" aqui. Token de
            // antes da fase nao tem a claim e conta como nao confirmado.
            new Claim(EmailVerifiedClaim, user.EmailVerifiedAt is null ? "false" : "true"),
        };

        var token = new JwtSecurityToken(
            claims: claims,
            expires: DateTime.UtcNow.Add(Expiration),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
