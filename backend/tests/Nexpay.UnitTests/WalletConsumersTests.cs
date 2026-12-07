using BuildingBlocks.Events;
using MassTransit;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Wallet.Application.Consumers;
using Wallet.Domain.Entities;
using Wallet.Domain.Repositories;
using DomainWallet = Wallet.Domain.Entities.Wallet;

namespace Nexpay.UnitTests;

public class WalletConsumersTests
{
    private static readonly Guid AdminUserId = Guid.Parse("6AC5426B-E850-4088-A4B6-02138BEE0067");

    [Fact]
    public async Task OrderDeliveredConsumer_ShouldSplit95PercentToMerchant_And5PercentToPlatformAdmin()
    {
        var merchantId = Guid.NewGuid();
        var merchantWalletId = Guid.NewGuid();
        var adminWalletId = Guid.NewGuid();

        var repoMock = new Mock<IWalletRepository>();
        repoMock.Setup(r => r.ExistsByUserIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        repoMock.Setup(r => r.CreditViaProcedureAsync(
                merchantId, 950_000m, It.IsAny<string>(), "SHOP-100", "MerchantSettlement", It.IsAny<CancellationToken>()))
            .ReturnsAsync(WalletTransaction.Create(merchantWalletId, 950_000m, "Credit", 0m, 950_000m, "SHOP-100", "MerchantSettlement", "Escrow settlement (95%) for order SHOP-100"));

        repoMock.Setup(r => r.CreditViaProcedureAsync(
                AdminUserId, 50_000m, It.IsAny<string>(), "SHOP-100", "PlatformFee", It.IsAny<CancellationToken>()))
            .ReturnsAsync(WalletTransaction.Create(adminWalletId, 50_000m, "Credit", 0m, 50_000m, "SHOP-100", "PlatformFee", "Platform fee (5%) for order SHOP-100"));

        var publishMock = new Mock<IPublishEndpoint>();
        var consumer = new OrderDeliveredConsumer(
            repoMock.Object,
            publishMock.Object,
            NullLogger<OrderDeliveredConsumer>.Instance);

        var msg = new OrderDeliveredIntegrationEvent(
            Guid.NewGuid(), DateTime.UtcNow, Guid.NewGuid(), "SHOP-100", Guid.NewGuid(), merchantId, 1_000_000m, 0.05m);
        var ctxMock = new Mock<ConsumeContext<OrderDeliveredIntegrationEvent>>();
        ctxMock.Setup(c => c.Message).Returns(msg);
        ctxMock.Setup(c => c.CancellationToken).Returns(CancellationToken.None);

        await consumer.Consume(ctxMock.Object);

        repoMock.Verify(r => r.CreditViaProcedureAsync(
            merchantId, 950_000m, It.IsAny<string>(), "SHOP-100", "MerchantSettlement", It.IsAny<CancellationToken>()), Times.Once);
        repoMock.Verify(r => r.CreditViaProcedureAsync(
            AdminUserId, 50_000m, It.IsAny<string>(), "SHOP-100", "PlatformFee", It.IsAny<CancellationToken>()), Times.Once);
        publishMock.Verify(p => p.Publish(It.IsAny<WalletCreditedIntegrationEvent>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public async Task OrderDeliveredConsumer_ShouldAutoCreateMissingWalletsBeforeCrediting()
    {
        var merchantId = Guid.NewGuid();
        var repoMock = new Mock<IWalletRepository>();
        repoMock.Setup(r => r.ExistsByUserIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        repoMock.Setup(r => r.CreditViaProcedureAsync(
                It.IsAny<Guid>(), It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Guid uid, decimal amt, string desc, string refId, string refType, CancellationToken _) =>
                WalletTransaction.Create(Guid.NewGuid(), amt, "Credit", 0m, amt, refId, refType, desc));

        var publishMock = new Mock<IPublishEndpoint>();
        var consumer = new OrderDeliveredConsumer(
            repoMock.Object,
            publishMock.Object,
            NullLogger<OrderDeliveredConsumer>.Instance);

        var msg = new OrderDeliveredIntegrationEvent(
            Guid.NewGuid(), DateTime.UtcNow, Guid.NewGuid(), "SHOP-101", Guid.NewGuid(), merchantId, 200_000m, 0.05m);
        var ctxMock = new Mock<ConsumeContext<OrderDeliveredIntegrationEvent>>();
        ctxMock.Setup(c => c.Message).Returns(msg);
        ctxMock.Setup(c => c.CancellationToken).Returns(CancellationToken.None);

        await consumer.Consume(ctxMock.Object);

        repoMock.Verify(r => r.AddAsync(It.IsAny<DomainWallet>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
        repoMock.Verify(r => r.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public async Task OrderRefundApprovedConsumer_ShouldCreditFullAmountToCustomerAndPublishEvent()
    {
        var customerId = Guid.NewGuid();
        var walletId = Guid.NewGuid();

        var repoMock = new Mock<IWalletRepository>();
        repoMock.Setup(r => r.ExistsByUserIdAsync(customerId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        repoMock.Setup(r => r.CreditViaProcedureAsync(
                customerId, 750_000m, It.IsAny<string>(), "SHOP-200", "Refund", It.IsAny<CancellationToken>()))
            .ReturnsAsync(WalletTransaction.Create(walletId, 750_000m, "Credit", 100_000m, 850_000m, "SHOP-200", "Refund", "Refund for order SHOP-200"));

        var publishMock = new Mock<IPublishEndpoint>();
        var consumer = new OrderRefundApprovedConsumer(
            repoMock.Object,
            publishMock.Object,
            NullLogger<OrderRefundApprovedConsumer>.Instance);

        var msg = new OrderRefundApprovedIntegrationEvent(
            Guid.NewGuid(), DateTime.UtcNow, Guid.NewGuid(), "SHOP-200", customerId, 750_000m, "Wrong item");
        var ctxMock = new Mock<ConsumeContext<OrderRefundApprovedIntegrationEvent>>();
        ctxMock.Setup(c => c.Message).Returns(msg);
        ctxMock.Setup(c => c.CancellationToken).Returns(CancellationToken.None);

        await consumer.Consume(ctxMock.Object);

        repoMock.Verify(r => r.CreditViaProcedureAsync(
            customerId, 750_000m, It.IsAny<string>(), "SHOP-200", "Refund", It.IsAny<CancellationToken>()), Times.Once);
        publishMock.Verify(p => p.Publish(
            It.Is<WalletCreditedIntegrationEvent>(e => e.UserId == customerId && e.Amount == 750_000m && e.BalanceAfter == 850_000m),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
