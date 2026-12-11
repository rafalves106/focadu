namespace Focadu.Api.Contracts;

/// <summary>Fase 121: criar token de integracao. `ExpiresInDays` opcional (padrao 90, maximo 365).</summary>
public record CreateIntegrationTokenRequest(string? Name, string[]? Scopes, int? ExpiresInDays);
