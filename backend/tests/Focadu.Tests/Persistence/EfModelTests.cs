using Focadu.Domain.Dailies;
using Focadu.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Focadu.Tests.Persistence;

/// <summary>
/// Fase 127: monta o modelo do EF sem abrir conexao. Uma propriedade derivada sem `Ignore` (foi o caso de
/// Daily.ProgressActivities) passa em todo teste de dominio e so derruba a Api no boot, em producao.
/// </summary>
public class EfModelTests
{
    [Fact]
    public void Model_Builds()
    {
        using var context = new FocaduDbContext(new DbContextOptionsBuilder<FocaduDbContext>().UseNpgsql("Host=nao-usado").Options);
        Assert.NotNull(context.Model.FindEntityType(typeof(Daily)));
    }
}
