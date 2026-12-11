using Focadu.Application.Admin;
using Focadu.Application.Exceptions;
using Xunit;

namespace Focadu.Tests.AiUsage;

public class AiUsageCustomRangeTests
{
    [Fact]
    public void CustomRange_CobreDeFromAteOFimDeTo()
    {
        var (name, from, to) = AiUsageMath.CustomRange(new DateOnly(2026, 12, 7), new DateOnly(2026, 12, 13));

        Assert.Equal("custom", name);
        Assert.InRange(to - from, TimeSpan.FromHours(7 * 24 - 1), TimeSpan.FromHours(7 * 24 + 1));
    }

    [Fact]
    public void CustomRange_UmDiaSoTemUmDia()
    {
        var day = new DateOnly(2026, 12, 7);
        var (_, from, to) = AiUsageMath.CustomRange(day, day);
        Assert.InRange(to - from, TimeSpan.FromHours(23), TimeSpan.FromHours(25));
    }

    [Theory]
    [InlineData(2026, 12, 7, null, null, null, "intervalo_incompleto")]
    [InlineData(null, null, null, 2026, 12, 7, "intervalo_incompleto")]
    [InlineData(2026, 12, 8, 2026, 12, 7, "intervalo_invalido")]
    [InlineData(2026, 1, 1, 2026, 12, 31, "intervalo_muito_longo")]
    public void CustomRange_Invalido_LancaCodigoEstavel(int? fy, int? fm, int? fd, int? ty, int? tm, int? td, string code)
    {
        DateOnly? from = fy is null ? null : new DateOnly(fy.Value, fm!.Value, fd!.Value);
        DateOnly? to = ty is null ? null : new DateOnly(ty.Value, tm!.Value, td!.Value);

        Assert.Equal(code, Assert.Throws<ValidationException>(() => AiUsageMath.CustomRange(from, to)).Code);
    }
}
