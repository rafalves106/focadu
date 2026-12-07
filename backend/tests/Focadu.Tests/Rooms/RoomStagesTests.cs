using Focadu.Application.Rooms;
using Xunit;

namespace Focadu.Tests.Rooms;

/// <summary>Fase 118: "etapas" do sala.json (dia prático: 1 sala em 3 etapas, uma por sessão).</summary>
public class RoomStagesTests
{
    private static string Room(string stages) => """
        {
          "titulo": "Identidade", "tipo": "desafio", "ordem": 1, "dificuldade": "Intermediária", "minutos": 110,
          "resumo": "r", "cenario": "c", "maquina": "Kali + Vitrine", "prerequisitos": [],
          "tarefas": [
            { "chave": "a", "titulo": "A", "elo": "e", "teoria": "t", "pergunta": "p", "formatoResposta": "f", "flag": "1", "dicas": ["d"] },
            { "chave": "b", "titulo": "B", "elo": "e", "teoria": "t", "pergunta": "p", "formatoResposta": "f", "flag": "2", "dicas": ["d"] },
            { "chave": "c", "titulo": "C", "elo": "e", "teoria": "t", "pergunta": "p", "formatoResposta": "f", "flag": "3", "dicas": ["d"] }
          ]
          STAGES
        }
        """.Replace("STAGES", stages);

    [Fact]
    public void Stages_CoveringAllTasksInOrder_AreKept()
    {
        var (room, errors) = RoomImporter.TryParse(Room(""","etapas":[{"titulo":"Achar","tarefas":["a"]},{"titulo":"Explorar","tarefas":["b"]},{"titulo":"Escalar","tarefas":["c"]}]"""), "id", "wstg", null);

        Assert.Empty(errors);
        Assert.Contains("Explorar", room!.Spec.StagesJson);
    }

    [Fact]
    public void RoomWithoutStages_HasNone()
    {
        var (room, errors) = RoomImporter.TryParse(Room(""), "id", "wstg", null);

        Assert.Empty(errors);
        Assert.Null(room!.Spec.StagesJson);
    }

    [Theory]
    [InlineData(""","etapas":[{"titulo":"Só","tarefas":["a","b","c"]}]""", "de 2 a 4")]
    [InlineData(""","etapas":[{"titulo":"1","tarefas":["a"]},{"titulo":"2","tarefas":["b"]}]""", "cobrir todas as tarefas")]
    [InlineData(""","etapas":[{"titulo":"1","tarefas":["b"]},{"titulo":"2","tarefas":["a","c"]}]""", "na ordem")]
    [InlineData(""","etapas":[{"titulo":"1","tarefas":["a","x"]},{"titulo":"2","tarefas":["b","c"]}]""", "'x' não existe")]
    [InlineData(""","etapas":[{"tarefas":["a"]},{"titulo":"2","tarefas":["b","c"]}]""", "titulo: obrigatório")]
    public void InvalidStages_AreRejected(string stages, string message)
    {
        var (room, errors) = RoomImporter.TryParse(Room(stages), "id", "wstg", null);

        Assert.Null(room);
        Assert.Contains(errors, e => e.Contains(message));
    }
}
