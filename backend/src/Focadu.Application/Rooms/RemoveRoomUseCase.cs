using Focadu.Application.Seed;
using Focadu.Domain.Repositories;

namespace Focadu.Application.Rooms;

public enum RoomRemovalStatus { NotFound, Blocked, NeedsConfirmation, WouldRemove, Removed }

public record RemoveRoomOptions(string Slug, bool DryRun = false, bool Confirm = false);

public record RemoveRoomReport(string CourseName, string Slug, bool DryRun, RoomRemovalStatus Status, string Detail);

/// <summary>
/// Comando <c>importar-salas &lt;curso&gt; --remover &lt;slug&gt;</c>: tira uma sala do ar. O <c>importar-salas</c> só cria e
/// atualiza; sem isto não havia como remover uma sala de produção (e SQL direto não é caminho, ver CLAUDE.md).
/// Recusa enquanto um dia ainda tem <c>salaDaSessao</c> apontando para ela (a sessão seguinte ficaria travada para sempre) ou
/// outra sala a tem como pré-requisito. Com progresso de aluno só remove com <c>--confirmar</c> (o progresso sai junto).
/// </summary>
public class RemoveRoomUseCase
{
    private readonly ICourseRepository _courses;
    private readonly IRoomRepository _rooms;
    private readonly IRoomProgressRepository _progresses;
    private readonly IUnitOfWork _unitOfWork;

    public RemoveRoomUseCase(ICourseRepository courses, IRoomRepository rooms, IRoomProgressRepository progresses, IUnitOfWork unitOfWork)
    {
        _courses = courses;
        _rooms = rooms;
        _progresses = progresses;
        _unitOfWork = unitOfWork;
    }

    public async Task<RemoveRoomReport> ExecuteAsync(string courseFolder, RemoveRoomOptions options, CancellationToken cancellationToken = default)
    {
        var manifestPath = CuratedContentLocator.Resolve(courseFolder, null, "curso.json", required: false)
            ?? throw new InvalidOperationException($"curso.json nao encontrado em conteudo/{courseFolder}.");
        var manifest = CuratedCourseImporter.ParseManifest(await File.ReadAllTextAsync(manifestPath, cancellationToken));
        var course = (await _courses.GetAllAsync(cancellationToken)).FirstOrDefault(c => c.Name == manifest.Name)
            ?? throw new InvalidOperationException($"O curso '{manifest.Name}' nao existe no banco.");

        var slug = options.Slug.Trim().ToLowerInvariant();
        var rooms = (await _rooms.ListByCourseAsync(course.Id, cancellationToken)).ToList();
        var room = rooms.FirstOrDefault(r => r.Slug == slug);
        if (room is null)
            return new RemoveRoomReport(course.Name, slug, options.DryRun, RoomRemovalStatus.NotFound, "a sala nao existe no banco");

        var days = await _rooms.ListDayNumbersPointingToAsync(course.Id, slug, cancellationToken);
        var dependents = rooms.Where(r => r.Slug != slug && r.Prerequisites.Contains(slug)).Select(r => r.Slug).ToList();
        var progressCount = (await _progresses.ListByRoomAsync(room.Id, cancellationToken)).Count;

        var plan = RoomRemovalPlanner.Decide(days, dependents, progressCount, options.Confirm, options.DryRun);
        if (plan.Status != RoomRemovalStatus.Removed)
            return new RemoveRoomReport(course.Name, slug, options.DryRun, plan.Status, plan.Detail);

        await _rooms.RemoveAsync(room, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return new RemoveRoomReport(course.Name, slug, options.DryRun, RoomRemovalStatus.Removed, plan.Detail);
    }
}

/// <summary>A regra de remover sala, sem banco (testada em RoomRemovalPlannerTests).</summary>
internal static class RoomRemovalPlanner
{
    internal static (RoomRemovalStatus Status, string Detail) Decide(
        IReadOnlyList<int> daysPointingToRoom, IReadOnlyList<string> dependentRooms, int studentsWithProgress, bool confirm, bool dryRun)
    {
        if (daysPointingToRoom.Count > 0)
            return (RoomRemovalStatus.Blocked,
                $"o(s) dia(s) {string.Join(", ", daysPointingToRoom)} ainda aponta(m) para a sala (salaDaSessao): tire a linha do dia e importe o dia antes");
        if (dependentRooms.Count > 0)
            return (RoomRemovalStatus.Blocked,
                $"a(s) sala(s) {string.Join(", ", dependentRooms)} tem(têm) esta como pre-requisito: remova ou troque antes");
        if (studentsWithProgress > 0 && !confirm)
            return (RoomRemovalStatus.NeedsConfirmation,
                $"{studentsWithProgress} aluno(s) tem progresso nesta sala e ele sai junto: rode de novo com --confirmar");

        var detail = studentsWithProgress > 0 ? $"progresso de {studentsWithProgress} aluno(s) removido junto" : "sem progresso de alunos";
        return dryRun ? (RoomRemovalStatus.WouldRemove, detail) : (RoomRemovalStatus.Removed, detail);
    }
}
