using Focadu.Application.Rooms;
using Xunit;

namespace Focadu.Tests.Rooms;

/// <summary>Regra de tirar uma sala do ar (importar-salas --remover): o que bloqueia, o que pede confirmação.</summary>
public class RoomRemovalPlannerTests
{
    private static readonly IReadOnlyList<int> NoDays = [];
    private static readonly IReadOnlyList<string> NoRooms = [];

    [Fact]
    public void DayStillPointingToTheRoom_Blocks_EvenWithConfirm()
    {
        // O dia travaria a sessão seguinte para sempre se a sala sumisse.
        var (status, detail) = RoomRemovalPlanner.Decide([22], NoRooms, studentsWithProgress: 0, confirm: true, dryRun: false);

        Assert.Equal(RoomRemovalStatus.Blocked, status);
        Assert.Contains("22", detail);
    }

    [Fact]
    public void RoomUsedAsPrerequisite_Blocks()
    {
        var (status, detail) = RoomRemovalPlanner.Decide(NoDays, ["sessao-27"], studentsWithProgress: 0, confirm: true, dryRun: false);

        Assert.Equal(RoomRemovalStatus.Blocked, status);
        Assert.Contains("sessao-27", detail);
    }

    [Fact]
    public void StudentProgress_NeedsConfirmation()
    {
        var (status, detail) = RoomRemovalPlanner.Decide(NoDays, NoRooms, studentsWithProgress: 1, confirm: false, dryRun: false);

        Assert.Equal(RoomRemovalStatus.NeedsConfirmation, status);
        Assert.Contains("--confirmar", detail);
    }

    [Fact]
    public void StudentProgress_WithConfirm_Removes()
    {
        var (status, _) = RoomRemovalPlanner.Decide(NoDays, NoRooms, studentsWithProgress: 2, confirm: true, dryRun: false);

        Assert.Equal(RoomRemovalStatus.Removed, status);
    }

    [Fact]
    public void NoProgress_RemovesWithoutConfirm()
    {
        var (status, detail) = RoomRemovalPlanner.Decide(NoDays, NoRooms, studentsWithProgress: 0, confirm: false, dryRun: false);

        Assert.Equal(RoomRemovalStatus.Removed, status);
        Assert.Contains("sem progresso", detail);
    }

    [Fact]
    public void DryRun_OnlyReportsWhatWouldHappen()
    {
        var (status, _) = RoomRemovalPlanner.Decide(NoDays, NoRooms, studentsWithProgress: 0, confirm: false, dryRun: true);

        Assert.Equal(RoomRemovalStatus.WouldRemove, status);
    }

    [Fact]
    public void BlockingComesBeforeTheProgressQuestion()
    {
        var (status, _) = RoomRemovalPlanner.Decide([22], NoRooms, studentsWithProgress: 3, confirm: false, dryRun: false);

        Assert.Equal(RoomRemovalStatus.Blocked, status);
    }
}
