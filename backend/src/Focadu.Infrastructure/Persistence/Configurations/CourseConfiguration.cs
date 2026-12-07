using Focadu.Domain.Courses;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Focadu.Infrastructure.Persistence.Configurations;

public class CourseConfiguration : IEntityTypeConfiguration<Course>
{
    public void Configure(EntityTypeBuilder<Course> builder)
    {
        builder.ToTable("Courses");
        builder.HasKey(c => c.Id);

        builder.Property(c => c.Name).IsRequired().HasMaxLength(200);
        builder.Property(c => c.Status).HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(c => c.Description).HasMaxLength(1000);
        // Fase 84: ficha do curso - mesmo array nativo do Postgres de User.Interests.
        builder.Property(c => c.Requirements).HasColumnType("text[]").IsRequired();
        builder.Property(c => c.RecommendedBefore).HasColumnType("text[]").IsRequired();
        builder.Property(c => c.PreparesText).HasMaxLength(500);
        builder.Property(c => c.OnlyForCohorts).IsRequired().HasDefaultValue(false);
        // Fase 97: marca de edicao do catalogo pelo Painel (nula = vale o curso.json).
        builder.Property(c => c.CatalogEditedAt);
        builder.Property(c => c.StatusSetByAdminAt);
        // Fase 111: formato de estudo (curso.json). Default no banco = o de sempre: Daily, 1 por dia.
        builder.Property(c => c.StudyFormat).HasConversion<string>().HasMaxLength(20).IsRequired().HasDefaultValue(Focadu.Domain.Courses.StudyFormat.Daily);
        builder.Property(c => c.SessionsPerDay).IsRequired().HasDefaultValue(1);
        // Fase 119: perfil do tutor (curso.json "tutor"). Tudo nulo = curso sem tutor.
        builder.Property(c => c.TutorName).HasMaxLength(Focadu.Domain.Courses.TutorProfile.MaxNameLength);
        builder.Property(c => c.TutorPersona).HasMaxLength(Focadu.Domain.Courses.TutorProfile.MaxPersonaLength);
        builder.Property(c => c.TutorLanguage).HasMaxLength(10);
        builder.Property(c => c.TutorVoiceLanguage).HasMaxLength(10);
        builder.Property(c => c.TutorAccentColor).HasMaxLength(7);
        builder.Property(c => c.TutorGreeting).HasMaxLength(Focadu.Domain.Courses.TutorProfile.MaxGreetingLength);
        builder.Ignore(c => c.Tutor);
        builder.Ignore(c => c.CanAutoPublish);
        builder.Ignore(c => c.CatalogEditedByAdmin);

        builder.HasMany(c => c.Monthlies)
            .WithOne()
            .HasForeignKey("CourseId")
            .OnDelete(DeleteBehavior.Cascade);
    }
}
