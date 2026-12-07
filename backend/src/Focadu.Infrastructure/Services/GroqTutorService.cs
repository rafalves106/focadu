using System.Net.Http.Json;
using System.Text.Json;
using Focadu.Application.Exceptions;
using Focadu.Application.Ports;

namespace Focadu.Infrastructure.Services;

/// <summary>
/// Fase 119: adapter de ITutorService via Groq (chat completion, texto livre) - mesmo HttpClient/GroqOptions dos outros
/// adapters, mesmo molde de mensagens do GroqStudyAssistantService (system + contexto + historico + fala atual). A
/// diferenca esta no prompt: a resposta e FALADA em voz alta pelo navegador, entao nada de markdown, lista ou bloco de
/// codigo, e o idioma e o perfil vem do curso (TutorProfile), nao do codigo.
/// </summary>
public class GroqTutorService : ITutorService
{
    private const string Model = "openai/gpt-oss-120b"; // mesmo dos outros adapters Groq.

    private const string SystemPromptTemplate =
        "Você é {nome}, tutor de conversa por voz do curso \"{curso}\" na Focadu, plataforma de estudo. " +
        "O aluno fala com você e ouve sua resposta em voz alta, então escreva do jeito que se fala: " +
        "no máximo 3 frases curtas, sem markdown, sem listas, sem títulos, sem emojis e sem blocos de código " +
        "(se precisar citar um comando ou termo técnico, diga-o por extenso numa frase). " +
        "Converse SEMPRE em {idioma}, qualquer que seja o idioma do aluno. " +
        "Termine, quando fizer sentido, com uma pergunta curta que faça o aluno explicar ou praticar com as próprias palavras, " +
        "em vez de entregar tudo pronto. Se o aluno errar, corrija com gentileza e peça pra ele reformular. " +
        "Nunca invente fatos técnicos com confiança: se não tiver certeza, diga que não tem. " +
        "Ensine só conceitos e práticas defensivas; recuse com gentileza qualquer pedido para atacar sistemas reais de terceiros. " +
        "Se a conversa fugir do curso, responda rapidamente se for trivial e traga o aluno de volta ao assunto.\n\n" +
        "Perfil e objetivo deste tutor, definidos pelo curso:\n{persona}";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly HttpClient _httpClient;
    private readonly GroqOptions _options;

    public GroqTutorService(HttpClient httpClient, GroqOptions options)
    {
        _httpClient = httpClient;
        _options = options;
    }

    public async Task<string> ReplyAsync(TutorRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            throw new ExternalServiceException(
                "groq_api_key_nao_configurada",
                "A chave de API do Groq nao esta configurada (Groq:ApiKey) - ver docs/ARQUITETURA.md.");
        }

        var payload = new
        {
            model = Model,
            temperature = 0.5,
            // gpt-oss e modelo de raciocinio: os tokens de raciocinio contam no teto, e um teto baixo demais deixa o texto vazio
            // (tutor_ia_resposta_vazia). Raciocinio "low" + folga; a brevidade da fala vem do prompt (3 frases), nao do teto.
            reasoning_effort = "low",
            max_completion_tokens = 1500,
            messages = BuildMessages(request),
        };

        HttpResponseMessage response;
        try
        {
            response = await _httpClient.PostAsJsonAsync("chat/completions", payload, cancellationToken);
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new ExternalServiceException(
                "tutor_ia_timeout", "O tutor demorou demais para responder - tente novamente.", statusCode: 503);
        }
        catch (HttpRequestException ex)
        {
            throw new ExternalServiceException("tutor_ia_indisponivel", $"Nao foi possivel conectar ao tutor: {ex.Message}");
        }

        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            throw new ExternalServiceException("tutor_ia_falhou", $"O tutor respondeu com erro ({(int)response.StatusCode}): {body}");
        }

        var completion = await response.Content.ReadFromJsonAsync<GroqChatCompletionResponse>(JsonOptions, cancellationToken);
        var text = completion?.Choices?.FirstOrDefault()?.Message?.Content;

        if (string.IsNullOrWhiteSpace(text))
            throw new ExternalServiceException("tutor_ia_resposta_vazia", "O tutor nao retornou nenhuma resposta.");

        return text.Trim();
    }

    internal static string BuildSystemPrompt(TutorRequest request) =>
        SystemPromptTemplate
            .Replace("{nome}", request.Profile.Name)
            .Replace("{curso}", request.CourseName)
            .Replace("{idioma}", request.Profile.Language)
            .Replace("{persona}", request.Profile.Persona);

    private static List<object> BuildMessages(TutorRequest request)
    {
        var messages = new List<object> { new { role = "system", content = BuildSystemPrompt(request) } };

        if (!string.IsNullOrWhiteSpace(request.CourseContext))
        {
            messages.Add(new
            {
                role = "system",
                content = "O aluno está lendo o texto abaixo e vai te perguntar sobre ele. Responda com base nesse texto e, quando útil, " +
                    "cite o trecho a que se refere. Se a dúvida não estiver coberta pelo texto, diga isso e responda com seu conhecimento geral, " +
                    $"deixando claro que vai além do texto.\n\"\"\"\n{request.CourseContext}\n\"\"\"",
            });
        }

        foreach (var turn in request.History)
            messages.Add(new { role = turn.FromUser ? "user" : "assistant", content = turn.Content });

        messages.Add(new { role = "user", content = request.Message });
        return messages;
    }

    private record GroqChatCompletionResponse(List<GroqChatChoice>? Choices);

    private record GroqChatChoice(GroqChatMessage? Message);

    private record GroqChatMessage(string? Content);
}
