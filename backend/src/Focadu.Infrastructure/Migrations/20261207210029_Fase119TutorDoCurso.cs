using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Focadu.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Fase119TutorDoCurso : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TutorAccentColor",
                table: "Courses",
                type: "character varying(7)",
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TutorGreeting",
                table: "Courses",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TutorLanguage",
                table: "Courses",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TutorName",
                table: "Courses",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TutorPersona",
                table: "Courses",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TutorVoiceLanguage",
                table: "Courses",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TutorAccentColor",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TutorGreeting",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TutorLanguage",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TutorName",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TutorPersona",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TutorVoiceLanguage",
                table: "Courses");
        }
    }
}
