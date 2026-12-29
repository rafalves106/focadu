using Focadu.Application.Ports;
using Focadu.Domain.Courses;
using Focadu.Domain.Dailies;
using Focadu.Domain.Enums;
using Focadu.Domain.Repositories;
using Focadu.Domain.Weeklies;

namespace Focadu.Application.Seed;

/// <summary>
/// Importador de dias (plano de curadoria, secao 7): `importar &lt;curso&gt; [--dia N] [--dry-run] [--confirmar]`.
/// Generaliza o ReimportFile (que so a ponte usava): atualiza QUALQUER dia a partir do dia-N.json em
/// conteudo/&lt;curso&gt;/. Para cada dia do curso.json:
/// 1. roda o linter e recusa o dia reprovado (e o dia fora do molde v1, salvo <c>AllowLegacy</c>);
/// 2. compara o hash do arquivo com <c>DailyTemplate.ContentHash</c>: sem mudanca, pula;
/// 3. dia novo e criado (e levado as matriculas); dia mudado e substituido por completo (texto, atividades, opcoes);
/// 4. se o dia mudado ja tem respostas de alunos, para e pede <c>--confirmar</c> (ver <see cref="ImportPlanner"/>);
/// 4b. com <c>--manter-respostas</c> (Fase 127), o dia mudado e trocado e as respostas passam para as atividades novas, se as
///    perguntas sao as mesmas (ver <see cref="AnswerKeeper"/>); se nao sao, o dia e recusado;
/// 5. <c>--dry-run</c> mostra o que mudaria e nao grava nada.
/// Corrigir um dia e editar o JSON e importar de novo, nunca escrever SQL a mao.
///
/// Projeto semanal: sem <c>--dia</c>, cada semana com <c>semana-N/projeto.json</c> tambem e importada
/// (linter de projeto, comparacao de conteudo, substituicao por completo de texto, briefing, slug,
/// variantes e referencias). Projeto ja iniciado por aluno (status alem de Pending) pede <c>--confirmar</c>.
/// </summary>
public class ImportCuratedDaysUseCase
{
    private readonly ICourseRepository _courseRepository;
    private readonly IEnrollmentRepository _enrollmentRepository;
    private readonly IWeeklyRepository _weeklyRepository;
    private readonly CuratedEnrollmentSync _enrollmentSync;
    private readonly IDayLinter _linter;
    private readonly IUnitOfWork _unitOfWork;

    public ImportCuratedDaysUseCase(
        ICourseRepository courseRepository, IEnrollmentRepository enrollmentRepository, IWeeklyRepository weeklyRepository,
        CuratedEnrollmentSync enrollmentSync, IDayLinter linter, IUnitOfWork unitOfWork)
    {
        _courseRepository = courseRepository;
        _enrollmentRepository = enrollmentRepository;
        _weeklyRepository = weeklyRepository;
        _enrollmentSync = enrollmentSync;
        _linter = linter;
        _unitOfWork = unitOfWork;
    }

    public async Task<ImportReport> ExecuteAsync(string courseSlug, ImportOptions options, CancellationToken cancellationToken = default)
    {
        var manifestPath = CuratedContentLocator.Resolve(courseSlug, null, "curso.json", required: false)
            ?? throw new InvalidOperationException($"curso.json nao encontrado em conteudo/{courseSlug}.");
        var manifest = CuratedCourseImporter.ParseManifest(await File.ReadAllTextAsync(manifestPath, cancellationToken));

        var existing = (await _courseRepository.GetAllAsync(cancellationToken)).FirstOrDefault(c => c.Name == manifest.Name);
        var courseCreated = existing is null;
        var course = existing is null
            ? CuratedCourseImporter.CreateCourse(manifest)
            : await _courseRepository.GetFullTemplateGraphAsync(existing.Id, cancellationToken)
                ?? throw new InvalidOperationException("Curso sumiu entre as duas leituras.");

        // Fase 111: formato de estudo (Daily / Sessions) do curso.json, reaplicado a cada importacao.
        var studyFormatChanged = !courseCreated && !options.DryRun
            ? CuratedCourseImporter.ApplyStudyFormat(course, manifest)
            : !courseCreated && (course.StudyFormat != CuratedCourseImporter.ParseStudyFormat(manifest.Formato)
                || (course.StudyFormat == StudyFormat.Sessions && course.SessionsPerDay != manifest.SessoesPorDia));

        // Fase 119: perfil do tutor do curso.json, reaplicado a cada importacao (nao mexe em dia nem em resposta de aluno).
        var tutorChanged = !courseCreated && !options.DryRun && CuratedCourseImporter.ApplyTutor(course, manifest);

        var (responsesByTemplate, reinforcementContentIds) = courseCreated
            ? (new Dictionary<Guid, int>(), new HashSet<Guid>())
            : await ReadStudentUseAsync(course.Id, cancellationToken);

        var outcomes = new List<DayOutcome>();
        var created = new List<CreatedDay>();
        var unchanged = new List<CreatedDay>();
        var titleChanged = false;
        var replaced = new List<(WeeklyTemplate Week, DailyTemplate Day)>();
        var newIdByOldId = new Dictionary<Guid, Guid>();

        foreach (var module in manifest.Modules.OrderBy(m => m.Number))
        {
            foreach (var week in module.Weeks.OrderBy(w => w.Number))
            {
                var days = options.OnlyProject ? [] : week.Days.OrderBy(d => d).Where(d => options.Day is null || options.Day == d).ToList();
                if (days.Count == 0) continue;

                // Estrutura (modulo/semana) so e criada de verdade fora do dry-run.
                var monthly = course.Monthlies.FirstOrDefault(m => m.Number == module.Number)
                    ?? (options.DryRun ? null : course.AddMonthly(module.Number, module.Title));
                var weeklyTemplate = monthly?.WeeklyTemplates.FirstOrDefault(w => w.Number == week.Number)
                    ?? (options.DryRun || monthly is null ? null : monthly.AddWeeklyTemplate(week.Number, week.Title, week.Theme));
                if (weeklyTemplate is not null && weeklyTemplate.PracticeLanguage is null)
                    weeklyTemplate.SetPracticeLanguage(manifest.PracticeLanguage);

                foreach (var dayNumber in days)
                {
                    var path = CuratedContentLocator.Resolve(courseSlug, $"semana-{week.Number}", $"dia-{dayNumber}.json", required: false);
                    if (path is null)
                    {
                        if (options.Day is not null) outcomes.Add(new DayOutcome(dayNumber, ImportStatus.NoFile, "arquivo nao existe"));
                        continue;
                    }

                    var json = await File.ReadAllTextAsync(path, cancellationToken);
                    var (fileDay, molde) = CuratedDayImporter.Peek(json);
                    if (fileDay != dayNumber)
                    {
                        outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"o arquivo diz dayNumber {fileDay}"));
                        continue;
                    }

                    // Fase 111: salaDaSessao precisa apontar para uma sala que existe em conteudo/<curso>/salas/.
                    if (CuratedDayImporter.PeekSessionRoom(json) is { } sessionRoom
                        && CuratedContentLocator.Resolve(courseSlug, $"salas/{sessionRoom}", "sala.json", required: false) is null)
                    {
                        outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"salaDaSessao \"{sessionRoom}\" nao existe em conteudo/{courseSlug}/salas/"));
                        continue;
                    }

                    // Fase 118: sessao so de sala (dia pratico). A sala precisa existir e ter essa etapa; o dia nao tem atividades,
                    // entao nao passa pelo molde v1 nem pelo linter de dia (a sala tem o proprio conferidor, importar-salas).
                    (string Room, int Stage)? roomStage;
                    try { roomStage = CuratedDayImporter.PeekRoomStage(json); }
                    catch (InvalidOperationException ex)
                    {
                        outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, ex.Message));
                        continue;
                    }
                    if (roomStage is { } stage)
                    {
                        var roomFile = CuratedContentLocator.Resolve(courseSlug, $"salas/{stage.Room}", "sala.json", required: false);
                        if (roomFile is null)
                        {
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"salaEtapa: a sala \"{stage.Room}\" nao existe em conteudo/{courseSlug}/salas/"));
                            continue;
                        }
                        var (parsedRoom, roomErrors) = Rooms.RoomImporter.TryParse(await File.ReadAllTextAsync(roomFile, cancellationToken), stage.Room, courseSlug, roomFolder: null);
                        if (parsedRoom is null || Rooms.RoomImporter.StageCount(parsedRoom) < stage.Stage)
                        {
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected,
                                parsedRoom is null ? $"salaEtapa: sala.json de \"{stage.Room}\" com erro ({roomErrors.Count})" : $"salaEtapa: a sala \"{stage.Room}\" nao tem a etapa {stage.Stage}"));
                            continue;
                        }
                    }

                    if (roomStage is null && molde != "v1" && !options.AllowLegacy)
                    {
                        outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, "dia fora do molde v1 (use --legado para importar dia antigo)"));
                        continue;
                    }

                    if (roomStage is null && !options.SkipLinter)
                    {
                        var lint = await _linter.LintAsync(path, courseSlug, cancellationToken);
                        if (!lint.Available)
                        {
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"linter indisponivel ({lint.UnavailableReason}); use --sem-linter para dispensar de forma explicita"));
                            continue;
                        }
                        if (!lint.Passed)
                        {
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"linter reprovou ({lint.Errors.Count} erro(s))", lint.Errors));
                            continue;
                        }
                    }

                    var newHash = CuratedDayImporter.ComputeHash(json);
                    var template = weeklyTemplate?.DailyTemplates.FirstOrDefault(d => d.DayNumber == dayNumber && d.Language is null);
                    var responses = template is not null && responsesByTemplate.TryGetValue(template.Id, out var n) ? n : 0;
                    var decision = ImportPlanner.Decide(template?.ContentHash, newHash, template is not null, responses, options.Confirm || options.KeepAnswers);

                    AnswerKeeperPlan? keep = null;
                    if (options.KeepAnswers && decision == ImportDecision.Replace && responses > 0)
                    {
                        keep = AnswerKeeper.Plan(
                            template!.Activities.OrderBy(a => a.OrderIndex).Select(a => (a.Type, a.Prompt)).ToList(),
                            CuratedDayImporter.PeekActivities(json));
                        if (keep.Refusal is not null)
                        {
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Rejected, $"--manter-respostas: {keep.Refusal}"));
                            continue;
                        }
                    }

                    switch (decision)
                    {
                        case ImportDecision.Skip:
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Unchanged, "sem mudanca (mesmo hash)"));
                            // Fase 120: o titulo nao entra no hash; dia igual so atualiza o nome.
                            if (!options.DryRun && template is not null)
                            {
                                var before = template.Title;
                                template.SetTitle(CuratedDayImporter.PeekTitle(json));
                                titleChanged |= template.Title != before;
                                // Fase 123: dia ja importado antes da fase ganha os termos sem reimportar (nao mexe em respostas).
                                var termsBefore = template.NewTermsJson;
                                template.SetNewTerms(CuratedDayImporter.PeekNewTerms(json));
                                titleChanged |= template.NewTermsJson != termsBefore;
                            }
                            if (weeklyTemplate is not null && template is not null)
                                unchanged.Add(new CreatedDay(weeklyTemplate, template));
                            break;
                        case ImportDecision.NeedsConfirmation:
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.NeedsConfirmation,
                                $"o dia mudou e tem {responses} resposta(s) de alunos; use --confirmar (as respostas das atividades trocadas deixam de aparecer; Dailies nao concluidas recomecam)"));
                            break;
                        case ImportDecision.Create:
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Created, "dia novo"));
                            if (!options.DryRun)
                            {
                                CuratedDayImporter.Import(weeklyTemplate!, json);
                                created.Add(new CreatedDay(weeklyTemplate!, weeklyTemplate!.DailyTemplates.First(d => d.DayNumber == dayNumber && d.Language is null)));
                            }
                            break;
                        case ImportDecision.Replace:
                            outcomes.Add(new DayOutcome(dayNumber, ImportStatus.Updated, keep is not null ? $"atualizado, {responses} resposta(s) mantida(s), {keep.ChangedPrompts} pergunta(s) com enunciado novo" : responses > 0 ? $"atualizado por completo ({responses} resposta(s) de alunos)" : "atualizado por completo"));
                            if (!options.DryRun)
                            {
                                var oldIds = template!.Activities.OrderBy(a => a.OrderIndex).Select(a => a.Id).ToList();
                                var previous = CuratedDayImporter.ReplaceDay(weeklyTemplate!, template!, json);
                                var stillUsed = weeklyTemplate!.DailyTemplates.SelectMany(d => d.Activities)
                                    .Where(a => a.ContentId is not null).Select(a => a.ContentId!.Value).ToHashSet();
                                // O reforco de um aluno mostra o texto do dia de origem: esse conteudo fica.
                                foreach (var contentId in previous.Where(id => !stillUsed.Contains(id) && !reinforcementContentIds.Contains(id)))
                                    weeklyTemplate.RemoveCuratedContent(contentId);
                                if (keep is not null)
                                {
                                    var newIds = template!.Activities.OrderBy(a => a.OrderIndex).Select(a => a.Id).ToList();
                                    foreach (var (from, to) in keep.Pairs) newIdByOldId[oldIds[from]] = newIds[to];
                                }
                                replaced.Add((weeklyTemplate, template!));
                            }
                            break;
                    }
                }
            }
        }

        var projectOutcomes = new List<ProjectOutcome>();
        var projectChanged = false;
        if (options.Day is null)
        {
            foreach (var week in manifest.Modules.OrderBy(m => m.Number).SelectMany(m => m.Weeks.OrderBy(w => w.Number)))
            {
                var projectPath = CuratedContentLocator.Resolve(courseSlug, $"semana-{week.Number}", "projeto.json", required: false);
                if (projectPath is null) continue;

                var weeklyTemplate = course.Monthlies.SelectMany(m => m.WeeklyTemplates).FirstOrDefault(w => w.Number == week.Number);
                var (outcome, changed) = await ImportProjectAsync(course, weeklyTemplate, week.Number, courseSlug, projectPath, options, cancellationToken);
                projectOutcomes.Add(outcome);
                projectChanged |= changed;
            }
        }

        var dailiesAdded = 0;
        var dailiesReset = 0;
        var answersKept = 0;
        var skipped = new List<string>();
        if (!options.DryRun && (created.Count > 0 || replaced.Count > 0 || courseCreated || projectChanged || studyFormatChanged || tutorChanged || titleChanged))
        {
            if (manifest.Published && course.CanAutoPublish && outcomes.Any(o => o.Status is ImportStatus.Created or ImportStatus.Updated))
                course.Activate();
            if (courseCreated)
                await _courseRepository.AddAsync(course, cancellationToken);

            if (replaced.Count > 0)
                (dailiesReset, answersKept) = await RefreshDailiesAsync(
                    course.Id, replaced.Select(r => r.Day.Id).ToHashSet(), options.KeepAnswers ? newIdByOldId : null, cancellationToken);

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            if (created.Count > 0 && !courseCreated)
            {
                (dailiesAdded, skipped) = await _enrollmentSync.SyncAsync(course.Id, created, cancellationToken);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
            }
        }

        // Dia que ja estava no curriculo mas nao chegou a alguma matricula (ex.: numero ocupado por um reforco): entrega agora.
        if (!options.DryRun && !courseCreated && unchanged.Count > 0)
        {
            var (missingAdded, missingSkipped) = await _enrollmentSync.SyncMissingAsync(course.Id, unchanged, cancellationToken);
            if (missingAdded > 0)
                await _unitOfWork.SaveChangesAsync(cancellationToken);
            dailiesAdded += missingAdded;
            skipped.AddRange(missingSkipped);
        }

        if (!options.DryRun && !courseCreated && await _enrollmentSync.BackfillMissingProjectsAsync(course.Id, cancellationToken) > 0)
            await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ImportReport(manifest.Name, courseCreated, options.DryRun, outcomes, dailiesAdded, dailiesReset, skipped, projectOutcomes,
            studyFormatChanged ? $"formato de estudo: {CuratedCourseImporter.ParseStudyFormat(manifest.Formato)}{(manifest.SessoesPorDia is { } perDay ? $", {perDay} sessoes por dia" : "")}" : null, answersKept);
    }

    private async Task<(ProjectOutcome Outcome, bool Changed)> ImportProjectAsync(
        Course course, WeeklyTemplate? weeklyTemplate, int weekNumber, string courseSlug, string path, ImportOptions options,
        CancellationToken cancellationToken)
    {
        if (!options.SkipLinter)
        {
            var lint = await _linter.LintAsync(path, courseSlug, cancellationToken);
            if (!lint.Available)
                return (new ProjectOutcome(weekNumber, ImportStatus.Rejected, $"linter de projeto indisponivel ({lint.UnavailableReason}); use --sem-linter para dispensar de forma explicita"), false);
            if (!lint.Passed)
                return (new ProjectOutcome(weekNumber, ImportStatus.Rejected, $"linter reprovou ({lint.Errors.Count} erro(s))", lint.Errors), false);
        }

        var json = await File.ReadAllTextAsync(path, cancellationToken);
        if (weeklyTemplate is null)
            return (new ProjectOutcome(weekNumber, ImportStatus.Created, "projeto novo (semana ainda nao existe no banco)"), false);
        if (weeklyTemplate.WeeklyProjectSpecText is null)
        {
            if (!options.DryRun) CuratedProjectImporter.Import(weeklyTemplate, json);
            return (new ProjectOutcome(weekNumber, ImportStatus.Created, "projeto novo"), true);
        }
        if (CuratedProjectImporter.Matches(weeklyTemplate, json))
            return (new ProjectOutcome(weekNumber, ImportStatus.Unchanged, "sem mudanca"), false);

        var started = await CountStartedProjectsAsync(course.Id, weeklyTemplate.Id, cancellationToken);
        if (started > 0 && !options.Confirm)
            return (new ProjectOutcome(weekNumber, ImportStatus.NeedsConfirmation,
                $"o projeto mudou e {started} aluno(s) ja iniciaram; use --confirmar (quem ja tem repositorio mantem o que tem; o enunciado novo vale para todos)"), false);

        if (!options.DryRun)
        {
            weeklyTemplate.ClearProject();
            CuratedProjectImporter.Import(weeklyTemplate, json);
        }
        return (new ProjectOutcome(weekNumber, ImportStatus.Updated, "projeto atualizado por completo (texto, briefing, repositorio, variantes e referencias)"), true);
    }

    /// <summary>Alunos com o projeto da semana alem de Pending (entregue ou avaliado).</summary>
    private async Task<int> CountStartedProjectsAsync(Guid courseId, Guid weeklyTemplateId, CancellationToken cancellationToken)
    {
        var started = 0;
        foreach (var enrollment in await _enrollmentRepository.GetByCourseIdAsync(courseId, cancellationToken))
            foreach (var weekly in await _weeklyRepository.GetByEnrollmentIdAsync(enrollment.Id, cancellationToken))
                if (weekly.WeeklyTemplateId == weeklyTemplateId && weekly.Project is { Status: not WeeklyProjectStatus.Pending })
                    started++;
        return started;
    }

    /// <summary>Respostas de alunos por DailyTemplate do curso (todas as matriculas) e os conteudos que os reforcos deles usam.</summary>
    private async Task<(Dictionary<Guid, int> Responses, HashSet<Guid> ReinforcementContentIds)> ReadStudentUseAsync(Guid courseId, CancellationToken cancellationToken)
    {
        var counts = new Dictionary<Guid, int>();
        var contentIds = new HashSet<Guid>();
        foreach (var enrollment in await _enrollmentRepository.GetByCourseIdAsync(courseId, cancellationToken))
            foreach (var weekly in await _weeklyRepository.GetByEnrollmentIdAsync(enrollment.Id, cancellationToken))
                foreach (var daily in weekly.Dailies)
                {
                    if (daily.Responses.Count > 0)
                        counts[daily.DailyTemplateId] = counts.GetValueOrDefault(daily.DailyTemplateId) + daily.Responses.Count;
                    if (daily.IsReinforcement)
                        contentIds.UnionWith(daily.Activities.Where(a => a.ContentId is not null).Select(a => a.ContentId!.Value));
                }
        return (counts, contentIds);
    }

    /// <summary>
    /// Dailies nao concluidas dos dias trocados recomecam; as concluidas mantem o historico (mesma regra da Fase 79). Com
    /// <paramref name="newIdByOldId"/> (Fase 127, --manter-respostas) nenhuma recomeca: as respostas passam para as atividades novas.
    /// </summary>
    private async Task<(int Reset, int Kept)> RefreshDailiesAsync(
        Guid courseId, HashSet<Guid> templateIds, IReadOnlyDictionary<Guid, Guid>? newIdByOldId, CancellationToken cancellationToken)
    {
        var reset = 0;
        var kept = 0;
        foreach (var enrollment in await _enrollmentRepository.GetByCourseIdAsync(courseId, cancellationToken))
            foreach (var weekly in await _weeklyRepository.GetByEnrollmentIdAsync(enrollment.Id, cancellationToken))
                foreach (var daily in weekly.Dailies.Where(d => templateIds.Contains(d.DailyTemplateId)))
                {
                    if (newIdByOldId is not null)
                    {
                        kept += daily.KeepAnswersAfterTemplateRefresh(newIdByOldId);
                        continue;
                    }
                    if (daily.HasEverCompleted) continue;
                    daily.ResetAfterTemplateRefresh();
                    reset++;
                }
        return (reset, kept);
    }
}

/// <summary>Decide o que fazer com um dia. Pura, para teste.</summary>
public static class ImportPlanner
{
    public static ImportDecision Decide(string? storedHash, string newHash, bool exists, int studentResponses, bool confirmed)
    {
        if (!exists) return ImportDecision.Create;
        if (storedHash == newHash) return ImportDecision.Skip;
        if (studentResponses > 0 && !confirmed) return ImportDecision.NeedsConfirmation;
        return ImportDecision.Replace;
    }
}

public enum ImportDecision { Create, Skip, Replace, NeedsConfirmation }

public enum ImportStatus { Created, Updated, Unchanged, NeedsConfirmation, Rejected, NoFile }

/// <param name="AllowLegacy">Importa tambem dia fora do molde v1 (so para a transicao).</param>
/// <param name="OnlyProject">Importa so o projeto.json das semanas, sem tocar nos dias (<c>--projeto</c>).</param>
/// <param name="KeepAnswers">Fase 127: troca o dia e passa as respostas dos alunos para as atividades novas (<c>--manter-respostas</c>).</param>
/// <param name="SkipLinter">Dispensa o linter de forma explicita (ex.: container sem Node).</param>
public record ImportOptions(int? Day = null, bool DryRun = false, bool Confirm = false, bool SkipLinter = false, bool AllowLegacy = false, bool OnlyProject = false, bool KeepAnswers = false);

public record DayOutcome(int DayNumber, ImportStatus Status, string Detail, IReadOnlyList<string>? Errors = null);

public record ProjectOutcome(int WeekNumber, ImportStatus Status, string Detail, IReadOnlyList<string>? Errors = null);

public record ImportReport(
    string CourseName, bool CourseCreated, bool DryRun, IReadOnlyList<DayOutcome> Days, int DailiesAdded, int DailiesReset,
    IReadOnlyList<string> Skipped, IReadOnlyList<ProjectOutcome>? Projects = null, string? StudyFormatChange = null, int AnswersKept = 0);
