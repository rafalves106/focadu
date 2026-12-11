using Focadu.Application.Achievements;
using Focadu.Application.Admin;
using Focadu.Application.Assistant;
using Focadu.Application.Content;
using Focadu.Application.Courses;
using Focadu.Application.Dailies;
using Focadu.Application.Enrollments;
using Focadu.Application.Gamification;
using Focadu.Application.Marketplace;
using Focadu.Application.Notes;
using Focadu.Application.Ports;
using Focadu.Application.Ranking;
using Focadu.Application.Referrals;
using Focadu.Application.Seed;
using Focadu.Application.Squads;
using Focadu.Application.System;
using Focadu.Application.Users;
using Focadu.Application.Weeklies;
using Microsoft.Extensions.DependencyInjection;

namespace Focadu.Application;

/// <summary>Composicao dos casos de uso da camada de aplicacao no container de DI.</summary>
public static class DependencyInjection
{
    public static IServiceCollection AddFocaduApplication(this IServiceCollection services)
    {
        // Fase 121, token de integracao (agente externo, so leitura).
        services.AddScoped<IntegrationTokenManagementUseCase>();
        services.AddScoped<IntegrationTokenAuthenticator>();

        // Fase 94, Painel de gestao.
        services.AddScoped<UserRoleAdminUseCase>();
        services.AddScoped<AdminAccessGuard>();
        services.AddScoped<IAiBudget, Shared.AiBudget>(); // Fase 101
        services.AddScoped<AiUsageReportUseCase>();
        services.AddScoped<AiUsageSettingsUseCase>();
        services.AddScoped<AdminStudentsUseCase>();
        services.AddScoped<AdminUserManagementUseCase>();
        services.AddScoped<AdminCoursesUseCase>();
        services.AddScoped<AdminInvitesUseCase>();
        services.AddScoped<AdminCurationUseCase>();
        services.AddScoped<AdminOverviewUseCase>();
        services.AddScoped<AdminRetentionUseCase>(); // Fase 103
        services.AddScoped<ProductMetrics.RecordScreenVisitUseCase>(); // Fase 103

        services.AddScoped<ListCoursesUseCase>();
        services.AddScoped<GetCourseDetailUseCase>();
        services.AddScoped<GetCourseCurriculumUseCase>();
        services.AddScoped<GetWeeklyDetailUseCase>();
        services.AddScoped<GetWeeklyTemplateDetailUseCase>();
        services.AddScoped<SubmitWeeklyProjectUseCase>();
        services.AddScoped<EvaluateWeeklyProjectUseCase>();
        services.AddScoped<ForgejoAccountProvisioner>();
        services.AddScoped<WeeklyProjectRepositoryProvisioner>();
        services.AddScoped<ChooseWeeklyProjectLanguageUseCase>();
        services.AddScoped<GenerateForgejoTokenUseCase>();
        services.AddScoped<AcceptTermsUseCase>();
        services.AddScoped<GetWeeklyProjectReadmeUseCase>();
        services.AddScoped<GenerateLinkedInDraftUseCase>();
        services.AddScoped<SubmitPublicationUseCase>();
        services.AddScoped<GetPublicationStatusUseCase>();
        services.AddScoped<GetDailyStateUseCase>();
        services.AddScoped<GetTodayUseCase>();
        services.AddScoped<StudyContextResolver>();
        services.AddScoped<StartOrResumeDailyUseCase>();
        services.AddScoped<SubmitActivityResponseUseCase>();
        services.AddScoped<SubmitVoiceSummaryResponseUseCase>();
        services.AddScoped<SubmitCodeStepResponseUseCase>();
        services.AddScoped<RequestCodeStepHintUseCase>(); // Fase 86
        services.AddScoped<LinkDailyCodeRepositoryUseCase>();
        services.AddScoped<CompleteDailyUseCase>();
        services.AddScoped<SeedWebSecurityCourseUseCase>();
        services.AddScoped<SyncBridgeDaysUseCase>();
        services.AddScoped<SeedCuratedCoursesUseCase>();
        services.AddScoped<CuratedEnrollmentSync>();
        services.AddScoped<ImportCuratedDaysUseCase>();
        services.AddScoped<SyncLabConfigUseCase>(); // Fase 86
        services.AddScoped<SyncCourseRecommendationsUseCase>();
        services.AddScoped<SeedCosmeticCatalogUseCase>();
        services.AddScoped<GetCuratedContentUseCase>();
        services.AddScoped<RegisterUserUseCase>();
        services.AddScoped<SendEmailVerificationUseCase>();
        services.AddScoped<ConfirmEmailVerificationUseCase>();
        services.AddScoped<SignupInviteAdminUseCase>();
        services.AddScoped<Enrollments.CourseAccess>();
        services.AddScoped<Enrollments.CohortEnrollment>();
        services.AddScoped<Admin.AdminCohortsUseCase>();
        services.AddScoped<LoginUserUseCase>();
        services.AddScoped<GetCurrentUserUseCase>();
        // Redefinicao de senha (Fase 41).
        services.AddScoped<RequestPasswordResetUseCase>();
        services.AddScoped<ResetPasswordUseCase>();
        services.AddScoped<CompleteProfileUseCase>();
        services.AddScoped<EnrollUserInCourseUseCase>();
        services.AddScoped<GetAvailableCoursesUseCase>();
        services.AddScoped<GetMyEnrollmentsUseCase>();
        services.AddScoped<GamificationCreditor>();
        services.AddScoped<StreakPauseWindows>();
        services.AddScoped<GetGamificationSummaryUseCase>();
        services.AddScoped<AcknowledgeStreakBreakUseCase>();
        services.AddScoped<GetStudyCalendarUseCase>();
        services.AddScoped<UpdateSquadFeedPrivacyUseCase>();
        services.AddScoped<MarkGuideSeenUseCase>();
        services.AddScoped<GetCourseRankingUseCase>();
        services.AddScoped<GetMarketplaceCatalogUseCase>();
        services.AddScoped<CreateAgentUseCase>();
        services.AddScoped<UpdateAgentSkinToneUseCase>();
        services.AddScoped<PurchaseCosmeticItemUseCase>();
        services.AddScoped<EquipCosmeticUseCase>();
        services.AddScoped<UnequipCosmeticUseCase>();
        services.AddScoped<GetUserBadgesUseCase>();
        services.AddScoped<GetReferralInfoUseCase>();
        services.AddScoped<CreateSquadUseCase>();
        services.AddScoped<JoinSquadUseCase>();
        services.AddScoped<LeaveSquadUseCase>();
        services.AddScoped<RemoveMemberUseCase>();
        services.AddScoped<SetSquadCoLeaderUseCase>();
        services.AddScoped<GetSquadRankingUseCase>();
        services.AddScoped<GetSquadHqUseCase>();
        services.AddScoped<ToggleSquadCheerUseCase>();
        services.AddScoped<GetMySquadJoinRequestUseCase>();
        services.AddScoped<CancelMySquadJoinRequestUseCase>();
        services.AddScoped<GetSquadJoinRequestsUseCase>();
        services.AddScoped<GetSquadJoinRequestCountUseCase>();
        services.AddScoped<DecideSquadJoinRequestUseCase>();
        // Status de IA (Fase 28) - badge do GlobalNav, agrega todo IAiProviderHealthCheck registrado.
        services.AddScoped<GetAiProviderStatusUseCase>();
        // Caderninho de Anotacoes (Fase 29).
        services.AddScoped<CreateNoteUseCase>();
        services.AddScoped<CreateWeeklyProjectNoteUseCase>();
        services.AddScoped<EditNoteUseCase>();
        services.AddScoped<DeleteNoteUseCase>();
        services.AddScoped<ListNotesUseCase>();
        services.AddScoped<Integration.GetReviewSourcesUseCase>();
        services.AddScoped<Integration.GetProgressUseCase>();
        services.AddScoped<GetWarmupUseCase>();
        services.AddScoped<Users.ResetUsersUseCase>();
        services.AddScoped<Feedback.SubmitDayFeedbackUseCase>();
        services.AddScoped<Feedback.GetDayFeedbackUseCase>();
        services.AddScoped<Feedback.AdminFeedbackReportUseCase>();
        services.AddScoped<Feedback.GetFeedbackReportUseCase>();
        services.AddScoped<ReviewDailyNotesUseCase>();
        services.AddScoped<ListNotesReviewsUseCase>();
        services.AddScoped<ListNoteTagsUseCase>();
        // Fase 110: Salas práticas
        services.AddScoped<Focadu.Application.Rooms.RoomAccess>();
        services.AddScoped<Focadu.Application.Rooms.ListRoomsUseCase>();
        services.AddScoped<Focadu.Application.Rooms.GetRoomStateUseCase>();
        services.AddScoped<Focadu.Application.Rooms.SetRoomMachineUseCase>();
        services.AddScoped<Focadu.Application.Rooms.SubmitRoomFlagUseCase>();
        services.AddScoped<Focadu.Application.Rooms.RevealRoomHintUseCase>();
        services.AddScoped<Focadu.Application.Rooms.SubmitRoomVoiceUseCase>();
        services.AddScoped<Focadu.Application.Rooms.GetRoomEnvironmentUseCase>();
        services.AddScoped<Focadu.Application.Rooms.ImportRoomsUseCase>();
        services.AddScoped<Focadu.Application.Rooms.RemoveRoomUseCase>();
        // Suporte Rapido de IA (Fase 32) - botao flutuante durante a sessao.
        services.AddScoped<AskStudyAssistantUseCase>();
        services.AddScoped<Tutor.GetTutorProfileUseCase>();
        services.AddScoped<Tutor.ChatWithTutorUseCase>();
        services.AddScoped<Tutor.TranscribeTutorAudioUseCase>();
        return services;
    }
}
