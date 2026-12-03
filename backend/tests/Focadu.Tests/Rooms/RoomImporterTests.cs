using Focadu.Application.Rooms;
using Focadu.Domain.Rooms;
using Xunit;

namespace Focadu.Tests.Rooms;

/// <summary>Fase 110: leitura e validação do sala.json (o importador faz as vezes de linter das salas).</summary>
public class RoomImporterTests
{
    private const string Valid = """
        {
          "titulo": "LojaServ", "tipo": "semana", "semana": 1, "ordem": 1, "dificuldade": "Fácil", "minutos": 45,
          "resumo": "r", "cenario": "c", "maquina": "Kali + LojaServ", "prerequisitos": [],
          "fechamento": { "pergunta": "Como corrigiria?", "respostaCorreta": "curada" },
          "tarefas": [
            { "chave": "portas", "titulo": "Portas", "teoria": "t", "pergunta": "Quais portas?", "formatoResposta": "porta, porta",
              "flag": "8080, 8443", "dicas": ["use o nmap"], "audio": { "pergunta": "Explique", "respostaCorreta": "curada" } }
          ]
        }
        """;

    [Fact]
    public void ValidFile_BecomesSpec_WithTheFlagOnlyAsHash()
    {
        var (room, errors) = RoomImporter.TryParse(Valid, "lojaserv", "web-security", roomFolder: null);

        Assert.Empty(errors);
        Assert.NotNull(room);
        Assert.Equal(RoomKind.Week, room!.Spec.Kind);
        Assert.Equal(RoomFlag.Hash("8080, 8443"), room.Tasks[0].FlagHash);
        Assert.DoesNotContain("8443", room.Tasks[0].FlagHash);
    }

    [Fact]
    public void MissingFields_AreListed()
    {
        var (room, errors) = RoomImporter.TryParse("""{ "tipo": "desafio", "tarefas": [ { "chave": "a" } ] }""", "x", "web-security", null);

        Assert.Null(room);
        Assert.Contains(errors, e => e.StartsWith("titulo"));
        Assert.Contains(errors, e => e.StartsWith("tarefas[1].flag"));
        Assert.Contains(errors, e => e.StartsWith("tarefas[1].elo"));
    }

    private const string Guided = """
        {
          "titulo": "Coleta", "tipo": "desafio", "ordem": 1, "dificuldade": "Intermediária", "minutos": 110,
          "resumo": "r", "cenario": "c", "maquina": "Kali + Vitrine", "prerequisitos": [],
          "anexos": [ { "nome": "escopo.md", "tipo": "Ordem de serviço", "blocos": [ { "tipo": "texto", "texto": "Autorizado: vitrine.lab" } ] } ],
          "cheatsheet": [ { "nome": "nmap", "resumo": "Mapeia portas.", "blocos": [
            { "tipo": "opcoes", "titulo": "Opções", "itens": [ { "chave": "-p-", "descricao": "Todas as portas." } ] },
            { "tipo": "codigo", "codigo": "nmap -sV <alvo>" } ] } ],
          "tarefas": [
            { "chave": "portas", "titulo": "Portas", "elo": "Superfície", "teoria": "t", "pergunta": "Que porta?", "formatoResposta": "só o número",
              "flag": "48080", "dicas": ["direção", "ferramenta", "sintaxe"],
              "teste": { "id": "WSTG-INFO-04", "url": "https://owasp.org/x" }, "achado": { "texto": "Porta 48080 aberta.", "resumo": "porta: 48080" } }
          ]
        }
        """;

    [Fact]
    public void RoomWithoutAudio_KeepsAttachmentsCheatSheetTestAndFinding()
    {
        var (room, errors) = RoomImporter.TryParse(Guided, "coleta", "wstg", roomFolder: null);

        Assert.Empty(errors);
        Assert.NotNull(room);
        Assert.Contains("escopo.md", room!.Spec.AttachmentsJson);
        Assert.Contains("nmap -sV <alvo>", room.Spec.CheatSheetJson);
        Assert.Equal("", room.Tasks[0].VoicePrompt);
        Assert.Equal("WSTG-INFO-04", room.Tasks[0].TestId);
        Assert.Equal("porta: 48080", room.Tasks[0].FindingNote);
        Assert.False(new Room(Guid.Empty, room.Spec, room.Tasks).HasVoice);
    }

    [Fact]
    public void AttachmentsAndCheatSheet_AreValidated()
    {
        var broken = Guided.Replace("\"tipo\": \"texto\", \"texto\": \"Autorizado: vitrine.lab\"", "\"tipo\": \"video\"")
            .Replace("\"tipo\": \"codigo\", \"codigo\": \"nmap -sV <alvo>\"", "\"tipo\": \"codigo\"");
        var (room, errors) = RoomImporter.TryParse(broken, "coleta", "wstg", null);

        Assert.Null(room);
        Assert.Contains(errors, e => e.StartsWith("anexos[1].blocos[1].tipo"));
        Assert.Contains(errors, e => e.StartsWith("cheatsheet[1].blocos[2].codigo"));
    }

    [Fact]
    public void RoomWithoutAudio_RefusesAFinalAndAPartialAudio()
    {
        var withFinal = Guided.Replace("\"prerequisitos\": [],", "\"prerequisitos\": [], \"fechamento\": { \"pergunta\": \"p\", \"respostaCorreta\": \"r\" },");
        var (room, errors) = RoomImporter.TryParse(withFinal, "coleta", "wstg", null);
        Assert.Null(room);
        Assert.Contains(errors, e => e.Contains("sem áudio"));

        var half = Guided.Replace("\"flag\": \"48080\",", "\"flag\": \"48080\", \"audio\": { \"pergunta\": \"explique\" },");
        (room, errors) = RoomImporter.TryParse(half, "coleta", "wstg", null);
        Assert.Null(room);
        Assert.Contains(errors, e => e.Contains("áudio"));
    }

    [Fact]
    public void RoomFolder_NeedsComposeAndStartScript()
    {
        var folder = Directory.CreateTempSubdirectory().FullName;
        try
        {
            var (_, errors) = RoomImporter.TryParse(Valid, "lojaserv", "web-security", folder);
            Assert.Contains("ambiente/compose.yml: arquivo obrigatório", errors);
            Assert.Contains("ambiente/iniciar.sh: arquivo obrigatório", errors);
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }
}
