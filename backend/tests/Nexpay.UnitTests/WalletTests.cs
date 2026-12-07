using Wallet.Domain.Exceptions;
using DomainWallet = Wallet.Domain.Entities.Wallet;

namespace Nexpay.UnitTests;

public class WalletTests
{
    [Fact]
    public void Create_ShouldInitializeZeroBalanceAndActiveStatus()
    {
        var userId = Guid.NewGuid();
        var wallet = DomainWallet.Create(userId, "vnd");

        Assert.Equal(userId, wallet.UserId);
        Assert.Equal(0m, wallet.Balance);
        Assert.Equal("VND", wallet.Currency);
        Assert.Equal("Active", wallet.Status);
    }

    [Fact]
    public void Credit_ShouldIncreaseBalanceAndRecordTransaction()
    {
        var wallet = DomainWallet.Create(Guid.NewGuid());

        var tx = wallet.Credit(500_000m, "VietQR Topup", "ORD-001", "Topup");

        Assert.Equal(500_000m, wallet.Balance);
        Assert.Equal("Credit", tx.Type);
        Assert.Equal(0m, tx.BalanceBefore);
        Assert.Equal(500_000m, tx.BalanceAfter);
        Assert.Single(wallet.Transactions);
    }

    [Fact]
    public void Debit_ShouldDecreaseBalanceWhenSufficientFunds()
    {
        var wallet = DomainWallet.Create(Guid.NewGuid());
        wallet.Credit(1_000_000m, "Initial topup");

        var tx = wallet.Debit(350_000m, "Order payment", "SHOP-001", "Payment");

        Assert.Equal(650_000m, wallet.Balance);
        Assert.Equal("Debit", tx.Type);
        Assert.Equal(1_000_000m, tx.BalanceBefore);
        Assert.Equal(650_000m, tx.BalanceAfter);
    }

    [Fact]
    public void Debit_ShouldThrowWhenInsufficientFunds()
    {
        var wallet = DomainWallet.Create(Guid.NewGuid());
        wallet.Credit(100_000m, "Topup");

        Assert.Throws<WalletDomainException>(() =>
            wallet.Debit(250_000m, "Overdraft attempt"));
        Assert.Equal(100_000m, wallet.Balance);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-50000)]
    public void CreditAndDebit_ShouldRejectNonPositiveAmounts(decimal invalidAmount)
    {
        var wallet = DomainWallet.Create(Guid.NewGuid());

        Assert.Throws<WalletDomainException>(() => wallet.Credit(invalidAmount, "Invalid"));
        Assert.Throws<WalletDomainException>(() => wallet.Debit(invalidAmount, "Invalid"));
    }
}
