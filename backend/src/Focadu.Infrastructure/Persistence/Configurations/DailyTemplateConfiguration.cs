using System.Text.Json;
using Focadu.Domain.Dailies;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Focadu.Infrastructure.Persistence.Configurations;

/// <summary>
/// Fase 13: curriculo (RENAME de DailyConfiguration - ver DailyTemplate). WeeklyTemplateId
/// nullable de proposito - null pros DailyTemplate "sinteticos" criados por reforco diario
/// (nunca pertencem a nenhuma WeeklyTemplate curricular, ver DailyTemplate.CreateSynthetic).
/// </summary>
public class DailyTemplateConfiguration : IEntityTypeConfiguration<DailyTemplate>
{
    public void Configure(EntityTypeBuilder<DailyTemplate> builder)
    {
        builder.ToTable("DailyTemplates");
        builder.HasKey(d => d.Id);

        builder.Property(d => d.DayNumber).IsRequired();
        builder.Property(d => d.WeeklyTemplateId);
        // Fase 69: variante de linguagem do dia (a ponte) - mesma conversao de WeeklyProject.Language.
        builder.Property(d => d.Language).HasConversion<string>().HasMaxLength(20);

        // Plano de curadoria (02/10/2026): molde, hash do arquivo curado e alvos de aprendizagem do dia.
        builder.Property(d => d.MoldeVersion).HasMaxLength(10);
        builder.Property(d => d.ContentHash).HasMaxLength(64);
        // Fase 111: sala da sessao (dia.json "salaDaSessao", molde D).
        builder.Property(d => d.SessionRoomSlug).HasMaxLength(100);
        builder.Property(d => d.Title).HasMaxLength(120);
        // Fase 123: termos novos do dia (dia.json "newTerms").
        builder.Property(d => d.NewTermsJson);
        builder.Ignore(d => d.NewTerms);
        // Fase 118: sessao so de sala (dia.json "salaEtapa"): sala e etapa que a sessao cumpre.
        builder.Property(d => d.RoomStageSlug).HasMaxLength(100);
        builder.Property(d => d.RoomStageNumber);
        builder.Ignore(d => d.IsRoomStage);
        // Fase 113: ponte intercalada (dia.json "formatoPonte": "intercalada").
        builder.Property(d => d.InterleavedBridge).IsRequired().HasDefaultValue(false);
        builder.Property(d => d.TargetsJson);
        builder.Ignore(d => d.Targets);

        // Fase 86: laboratorio de codigo do dia (nulo = sem laboratorio) - um valor, guardado como JSON em
        // texto. O comparador serializa porque LabConfig tem listas (a igualdade de record as compara por referencia).
        var labJson = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        builder.Property(d => d.Lab)
            .HasConversion(
                v => v == null ? null : JsonSerializer.Serialize(v, labJson),
                v => v == null ? null : JsonSerializer.Deserialize<LabConfig>(v, labJson))
            .HasColumnName("LabConfig")
            .Metadata.SetValueComparer(new ValueComparer<LabConfig?>(
                (a, b) => JsonSerializer.Serialize(a, labJson) == JsonSerializer.Serialize(b, labJson),
                v => v == null ? 0 : JsonSerializer.Serialize(v, labJson).GetHashCode(),
                v => v == null ? null : JsonSerializer.Deserialize<LabConfig>(JsonSerializer.Serialize(v, labJson), labJson)));

        builder.HasMany(d => d.Activities)
            .WithOne()
            .HasForeignKey(a => a.DailyTemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        // Nulls nao colidem entre si num indice unico do Postgres - varios DailyTemplate
        // sinteticos (WeeklyTemplateId = null) convivem sem violar isso. Fase 69: a linguagem entra
        // no indice (a ponte tem um DailyTemplate por linguagem no mesmo DayNumber). Com Language
        // nulo o indice nao impede um 2o dia unico no mesmo DayNumber - quem garante isso e
        // WeeklyTemplate.AddDailyTemplate.
        builder.HasIndex(d => new { d.WeeklyTemplateId, d.DayNumber, d.Language }).IsUnique();
    }
}
