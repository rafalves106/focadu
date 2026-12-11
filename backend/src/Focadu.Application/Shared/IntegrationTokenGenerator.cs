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

    /// <summary>
    /// Extrai o prefixo publico de um token bem formado; null se o formato nao e o do token de integracao. O segredo e base64url
    /// e pode conter "_", entao o corte e posicional (marcador + 8 hex + "_" + resto), nunca por Split("_").
    /// </summary>
    public static string? ExtractPrefix(string? token)
    {
        const int idLength = IdBytes * 2;
        const int minSecretLength = 40;
        if (string.IsNullOrEmpty(token) || !token.StartsWith(Marker, StringComparison.Ordinal)) return null;
        if (token.Length < Marker.Length + idLength + 1 + minSecretLength) return null;
        if (token[Marker.Length + idLength] != '_') return null;
        var id = token.AsSpan(Marker.Length, idLength);
        foreach (var c in id)
            if (!char.IsAsciiHexDigitLower(c)) return null;
        return token[..(Marker.Length + idLength)];
    }

    public static bool Matches(string token, string expectedHash) =>
        CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Hash(token)), Encoding.ASCII.GetBytes(expectedHash));
}
