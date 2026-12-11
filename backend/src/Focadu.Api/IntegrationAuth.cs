using System.Security.Claims;
using System.Text.Encodings.Web;
using Focadu.Api.ErrorHandling;
using Focadu.Application.Users;
using Focadu.Domain.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

namespace Focadu.Api;

/// <summary>
/// Fase 121: autenticacao por token de integracao, ADITIVA ao cookie. Esquema proprio, acionado so nas rotas
/// `/api/integration/*` (via politica de escopo): o cookie de sessao segue exatamente como era e nenhum dos dois
/// credenciais abre a porta do outro. O JWT le so o cookie (nunca o header Authorization), entao o token de integracao
/// nao abre as rotas de gestao de token nem nenhuma rota do app; e o JWT de sessao, mesmo colado no header, nao tem o
/// formato `fcd_...` e cai em 401.
/// </summary>
public static class IntegrationAuth
{
    public const string Scheme = "IntegrationToken";
    public const string ScopeClaim = "scope";
    public const string TokenIdClaim = "integration_token_id";
    private const string FailureItem = "integration_failure";

    public static string PolicyFor(string scope) => $"integration:{scope}";

    public static void AddIntegrationAuthentication(this AuthenticationBuilder builder) =>
        builder.AddScheme<AuthenticationSchemeOptions, IntegrationTokenHandler>(Scheme, _ => { });

    public static void AddIntegrationPolicies(this AuthorizationOptions options)
    {
        foreach (var scope in IntegrationScopes.All)
            options.AddPolicy(PolicyFor(scope), policy => policy
                .AddAuthenticationSchemes(Scheme)
                .RequireAuthenticatedUser()
                .RequireClaim(ScopeClaim, scope));
    }

    /// <summary>Exige um escopo especifico: sem token valido 401; token valido sem o escopo 403. Nunca "qualquer token valido".</summary>
    public static TBuilder RequireIntegrationScope<TBuilder>(this TBuilder builder, string scope) where TBuilder : IEndpointConventionBuilder =>
        builder.RequireAuthorization(PolicyFor(scope));

    /// <summary>Exige TODOS os escopos listados (rota que cruza dados de dois escopos, ex.: fontes de revisao). Falta um: 403.</summary>
    public static TBuilder RequireIntegrationScopes<TBuilder>(this TBuilder builder, params string[] scopes) where TBuilder : IEndpointConventionBuilder
    {
        foreach (var scope in scopes) builder.RequireAuthorization(PolicyFor(scope));
        return builder;
    }

    private sealed class IntegrationTokenHandler : AuthenticationHandler<AuthenticationSchemeOptions>
    {
        private readonly IntegrationTokenAuthenticator _authenticator;

        public IntegrationTokenHandler(
            IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, IntegrationTokenAuthenticator authenticator)
            : base(options, logger, encoder)
        {
            _authenticator = authenticator;
        }

        protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var header = Request.Headers.Authorization.ToString();
            const string bearer = "Bearer ";
            if (!header.StartsWith(bearer, StringComparison.OrdinalIgnoreCase))
                return AuthenticateResult.NoResult();

            var token = header[bearer.Length..].Trim();
            var ip = Context.Connection.RemoteIpAddress?.ToString();
            var result = await _authenticator.AuthenticateAsync(token, ip, DateTime.UtcNow, Context.RequestAborted);

            if (result.Principal is not { } who)
            {
                // So o tipo de falha vai pro contexto (nunca o token): a resposta distingue conta desativada e e-mail pendente.
                Context.Items[FailureItem] = result.Failure;
                return AuthenticateResult.Fail("token_de_integracao_invalido");
            }

            var claims = new List<Claim>
            {
                new("sub", who.UserId.ToString()),
                new(TokenIdClaim, who.TokenId.ToString()),
                new("email_verified", who.EmailVerified ? "true" : "false"),
            };
            claims.AddRange(who.Scopes.Select(s => new Claim(ScopeClaim, s)));
            var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, IntegrationAuth.Scheme, "sub", null));
            return AuthenticateResult.Success(new AuthenticationTicket(principal, IntegrationAuth.Scheme));
        }

        protected override async Task HandleChallengeAsync(AuthenticationProperties properties)
        {
            var failure = Context.Items.TryGetValue(FailureItem, out var f) ? f as IntegrationAuthFailure? : null;
            var (status, error, message) = failure switch
            {
                IntegrationAuthFailure.AccountDisabled => (StatusCodes.Status401Unauthorized, "conta_desativada", "Esta conta foi desativada. Fale com quem administra a Focadu."),
                IntegrationAuthFailure.EmailNotVerified => (StatusCodes.Status403Forbidden, "email_nao_verificado", "Confirme o seu e-mail com o codigo que mandamos."),
                _ => (StatusCodes.Status401Unauthorized, "nao_autenticado", "Token de integracao ausente, invalido, expirado ou revogado."),
            };
            Response.StatusCode = status;
            await Response.WriteAsJsonAsync(new ErrorResponse(error, message));
        }

        protected override async Task HandleForbiddenAsync(AuthenticationProperties properties)
        {
            Response.StatusCode = StatusCodes.Status403Forbidden;
            await Response.WriteAsJsonAsync(new ErrorResponse("escopo_insuficiente", "Este token nao tem o escopo necessario para esta rota."));
        }
    }
}
