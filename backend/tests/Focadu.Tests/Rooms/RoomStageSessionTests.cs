using Focadu.Application.Dailies;
using Focadu.Application.Seed;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Exceptions;
using Focadu.Domain.Rooms;
using Focadu.Domain.Weeklies;
using Focadu.Tests.TestHelpers;
using Xunit;

namespace Focadu.Tests.Rooms;

/// <summary>Fase 118: sessão só de sala (dia prático, 1 sala em 3 etapas, uma por sessão).</summary>
public class RoomStageSessionTests
{
    private const string StageDay = """{ "dayNumber": 37, "moldeVersion": "sala-etapa", "curatedContents": [], "activities": [], "salaEtapa": { "sala": "Identidade", "etapa": 2 } }""";

    [Fact]
    public void PeekRoomStage_ReadsRoomAndStage_AndLowercasesTheSlug()
    {
        Assert.Equal(("identidade", 2), CuratedDayImporter.PeekRoomStage(StageDay));
    }

    [Fact]
    public void PeekRoomStage_OrdinaryDay_IsNull()
    {
        Assert.Null(CuratedDayImporter.PeekRoomStage("""{ "dayNumber": 1, "curatedContents": [], "activities": [] }"""));
    }

    [Theory]
    [InlineData("""{ "dayNumber": 37, "curatedContents": [], "activities": [], "salaEtapa": { "sala": "x", "etapa": 5 } }""", "de 1 a 4")]
    [InlineData("""{ "dayNumber": 37, "curatedContents": [], "activities": [], "salaEtapa": { "sala": "", "etapa": 1 } }""", "precisa de")]
    [InlineData("""{ "dayNumber": 37, "curatedContents": [], "activities": [], "salaDaSessao": "x", "salaEtapa": { "sala": "x", "etapa": 1 } }""", "salaDaSessao")]
    [InlineData("""{ "dayNumber": 37, "curatedContents": [{ "ref": "r", "type": "Reading", "title": "t" }], "activities": [], "salaEtapa": { "sala": "x", "etapa": 1 } }""", "nao tem atividades")]
    public void PeekRoomStage_InvalidCombinations_AreRejected(string json, string message)
    {
        var ex = Assert.Throws<InvalidOperationException>(() => CuratedDayImporter.PeekRoomStage(json));
        Assert.Contains(message, ex.Message);
    }

    [Fact]
    public void Template_SetRoomStage_RequiresBothOrNeither_AndStageFromOneToFour()
    {
        var weekly = DailyFixtures.NewWeekly();
        var daily = DailyFixtures.NewDaily(weekly, 37, DailyFixtures.Today);

        Assert.False(daily.Template.IsRoomStage);
        daily.Template.SetRoomStage("Identidade", 1);
        Assert.True(daily.Template.IsRoomStage);
        Assert.Equal("identidade", daily.Template.RoomStageSlug);
        Assert.Throws<DomainException>(() => daily.Template.SetRoomStage("identidade", null));
        Assert.Throws<DomainException>(() => daily.Template.SetRoomStage("identidade", 5));
        daily.Template.SetRoomStage(null, null);
        Assert.False(daily.Template.IsRoomStage);
    }

    [Fact]
    public void Mapper_ExposesTheRoomStage_OnlyOnStageSessions()
    {
        var weekly = DailyFixtures.NewWeekly();
        var ordinary = DailyFixtures.NewDaily(weekly, 36, DailyFixtures.Today);
        var stage = DailyFixtures.NewDaily(weekly, 37, DailyFixtures.Today);
        stage.Template.SetRoomStage("identidade", 3);

        Assert.Null(DailyStateMapper.ToDto(ordinary, DailyAccessMode.Start).RoomStage);
        var dto = DailyStateMapper.ToDto(stage, DailyAccessMode.Start).RoomStage;
        Assert.Equal(new DailyRoomStageDto("identidade", 3), dto);
    }

    private static Room StagedRoom()
    {
        var spec = new RoomSpec("identidade", "Identidade", RoomKind.Challenge, null, "Intermediária", 110, "r", "c", "m", [], "", "", 1, "h", "wstg",
            StagesJson: """[{"titulo":"Achar","tarefas":["a","b"]},{"titulo":"Explorar","tarefas":["c"]}]""");
        return new Room(Guid.NewGuid(), spec,
            [RoomProgressTests.Task("a", "1"), RoomProgressTests.Task("b", "2"), RoomProgressTests.Task("c", "3")]);
    }

    [Fact]
    public void TasksOfStage_ReturnsTheTasksOfThatStage_InRoomOrder()
    {
        var room = StagedRoom();

        Assert.Equal(["a", "b"], room.TasksOfStage(1).Select(t => t.Key));
        Assert.Equal(["c"], room.TasksOfStage(2).Select(t => t.Key));
        Assert.Empty(room.TasksOfStage(3));
        Assert.Empty(room.TasksOfStage(0));
    }

    [Fact]
    public void TasksOfStage_RoomWithoutStages_IsEmpty()
    {
        var room = new Room(Guid.NewGuid(),
            new RoomSpec("x", "X", RoomKind.Challenge, null, "F", 30, "r", "c", "m", [], "", "", 1, "h", "wstg"),
            [RoomProgressTests.Task("a", "1")]);

        Assert.Empty(room.TasksOfStage(1));
    }

    [Fact]
    public void StageInfo_CountsTheTasksDoneOfTheStage_AndFlagsDone()
    {
        var room = StagedRoom();
        var progress = new RoomProgress(Guid.NewGuid(), room.Id, DateTime.UtcNow);

        var none = StudyContextResolver.StageInfo("identidade", 1, room, progress);
        Assert.Equal((2, 0, false), (none.TaskCount, none.TasksDone, none.Done));

        progress.SubmitFlag(room, room.Tasks[0].Id, "1", DateTime.UtcNow);
        progress.RecordVoice(room, room.Tasks[0].Id, 90, "t", null, null, DateTime.UtcNow);
        var half = StudyContextResolver.StageInfo("identidade", 1, room, progress);
        Assert.Equal((2, 1, false), (half.TaskCount, half.TasksDone, half.Done));
        Assert.Equal(room.Id, half.RoomId);
        Assert.Equal("Identidade", half.RoomTitle);
    }

    [Fact]
    public void StageInfo_RoomNotImportedOrStageMissing_HasNoTasks_SoItNeverTrapsTheStudent()
    {
        var notImported = StudyContextResolver.StageInfo("identidade", 2, null, null);
        Assert.Equal((0, false), (notImported.TaskCount, notImported.Done));
        Assert.Null(notImported.RoomId);

        var noSuchStage = StudyContextResolver.StageInfo("identidade", 3, StagedRoom(), null);
        Assert.Equal(0, noSuchStage.TaskCount);
    }

    [Fact]
    public void NextStage_OpensRightAfterThePreviousOne_InTheSameDay_UntilTheDailyQuota()
    {
        var weekly = DailyFixtures.NewWeekly();
        var study = StudyContext.ForSessions(3, null);
        var stage1 = DailyFixtures.NewDaily(weekly, 37, DailyFixtures.Today);
        var stage2 = DailyFixtures.NewDaily(weekly, 38, DailyFixtures.Today);
        var stage3 = DailyFixtures.NewDaily(weekly, 39, DailyFixtures.Today);
        stage1.Template.SetRoomStage("identidade", 1);
        stage2.Template.SetRoomStage("identidade", 2);
        stage3.Template.SetRoomStage("identidade", 3);

        Assert.Equal(DailyAccessMode.Start, weekly.EvaluateDailyAccess(stage1.Id, DailyFixtures.Today, true, null, study));
        stage1.Start();
        stage1.Complete();

        Assert.Equal(DailyAccessMode.Start, weekly.EvaluateDailyAccess(stage2.Id, DailyFixtures.Today, true, null, study));
        stage2.Start();
        stage2.Complete();
        Assert.Equal(DailyAccessMode.Start, weekly.EvaluateDailyAccess(stage3.Id, DailyFixtures.Today, true, null, study));
    }
}
