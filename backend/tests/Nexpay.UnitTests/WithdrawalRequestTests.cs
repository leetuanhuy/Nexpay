using Wallet.Domain.Entities;

namespace Nexpay.UnitTests;

public class WithdrawalRequestTests
{
    [Fact]
    public void Create_ShouldTrimFieldsAndSetPendingStatus()
    {
        var req = WithdrawalRequest.Create(
            Guid.NewGuid(),
            Guid.NewGuid(),
            500_000m,
            "  Vietcombank  ",
            " 0123456789 ",
            " NGUYEN VAN A ");

        Assert.Equal("Pending", req.Status);
        Assert.Equal(500_000m, req.Amount);
        Assert.Equal("Vietcombank", req.BankName);
        Assert.Equal("0123456789", req.AccountNumber);
        Assert.Equal("NGUYEN VAN A", req.AccountHolder);
        Assert.Null(req.ProcessedAtUtc);
    }

    [Fact]
    public void TryResolve_ShouldApproveOnce_AndPreventDoubleResolution()
    {
        var req = WithdrawalRequest.Create(
            Guid.NewGuid(),
            Guid.NewGuid(),
            1_000_000m,
            "Techcombank",
            "1903123456789",
            "TEST USER");

        var firstOk = req.TryResolve(approve: true, note: "Disbursed via Napas", out var firstErr);
        Assert.True(firstOk);
        Assert.Null(firstErr);
        Assert.Equal("Approved", req.Status);
        Assert.Equal("Disbursed via Napas", req.AdminNote);
        Assert.NotNull(req.ProcessedAtUtc);

        var secondOk = req.TryResolve(approve: false, note: "Retry", out var secondErr);
        Assert.False(secondOk);
        Assert.NotNull(secondErr);
        Assert.Equal("Approved", req.Status);
    }
}
