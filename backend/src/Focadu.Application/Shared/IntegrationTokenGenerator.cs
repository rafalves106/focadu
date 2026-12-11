using System.Security.Cryptography;
using System.Text;

namespace Focadu.Application.Shared;

/// <summary>
/// Gera e confere o segredo do token de integracao (Fase 121). Formato: <c>fcd_&lt;id publico&gt;_&lt;segredo&gt;</c>, com 8 hex
/// de id e 32 bytes aleatorios (CSPRNG) em base64url no segredo. O prefixo <c>fcd_&lt;id&gt;</c> nao e secreto: identifica o
/// token na tela e na busca; a validade vem do hash (SHA-256, bom pra segredo de alta entropia) comparado em tempo
/// constante. Nunca se busca por texto puro. O formato nunca se confunde com o JWT de sessao (que comeca com "eyJ").
/// </summary>
internal static class IntegrationTokenGenerator
{
    public const string Marker = "fcd_";
    private const int IdBytes = 4;
    private const int SecretBytes = 32;

    public static (string Token, string Prefix) Generate()
    {
        var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(IdBytes)).ToLowerInvariant();
        var secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(SecretBytes))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');
        var prefix = $"{Marker}{id}";
        return ($"{prefix}_{secret}", prefix);
    }

    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    /// <summary>Extrai o prefixo publico de um token bem formado; null se o formato nao e o do token de integracao.</summary>
    public static string? ExtractPrefix(string? token)
    {
        if (string.IsNullOrEmpty(token) || !token.StartsWith(Marker, StringComparison.Ordinal)) return null;
        var parts = token.Split('_');
        if (parts.Length != 3 || parts[1].Length != IdBytes * 2 || parts[2].Length < 40) return null;
        return $"{Marker}{parts[1]}";
    }

    public static bool Matches(string token, string expectedHash) =>
        CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Hash(token)), Encoding.ASCII.GetBytes(expectedHash));
}
