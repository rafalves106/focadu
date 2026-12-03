using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Focadu.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Fase117SalasSemVoz : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Finding",
                table: "RoomTasks",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FindingNote",
                table: "RoomTasks",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TestId",
                table: "RoomTasks",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TestUrl",
                table: "RoomTasks",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "HintsUsed",
                table: "RoomTaskResults",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "AttachmentsJson",
                table: "Rooms",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "CheatSheetJson",
                table: "Rooms",
                type: "text",
                nullable: false,
                defaultValue: "[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Finding",
                table: "RoomTasks");

            migrationBuilder.DropColumn(
                name: "FindingNote",
                table: "RoomTasks");

            migrationBuilder.DropColumn(
                name: "TestId",
                table: "RoomTasks");

            migrationBuilder.DropColumn(
                name: "TestUrl",
                table: "RoomTasks");

            migrationBuilder.DropColumn(
                name: "HintsUsed",
                table: "RoomTaskResults");

            migrationBuilder.DropColumn(
                name: "AttachmentsJson",
                table: "Rooms");

            migrationBuilder.DropColumn(
                name: "CheatSheetJson",
                table: "Rooms");
        }
    }
}
