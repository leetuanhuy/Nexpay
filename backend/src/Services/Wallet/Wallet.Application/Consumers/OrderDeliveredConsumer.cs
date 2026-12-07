using BuildingBlocks.Events;
using MassTransit;
using Microsoft.Extensions.Logging;
using Wallet.Domain.Repositories;
using DomainWallet = Wallet.Domain.Entities.Wallet;

namespace Wallet.Application.Consumers;

public class OrderDeliveredConsumer : IConsumer<OrderDeliveredIntegrationEvent>
{
    private static readonly Guid PlatformAdminUserId = Guid.Parse("6AC5426B-E850-4088-A4B6-02138BEE0067");

    private readonly IWalletRepository _walletRepository;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<OrderDeliveredConsumer> _logger;

    public OrderDeliveredConsumer(
        IWalletRepository walletRepository,
        IPublishEndpoint publishEndpoint,
        ILogger<OrderDeliveredConsumer> logger)
    {
        _walletRepository = walletRepository;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<OrderDeliveredIntegrationEvent> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;

        // Ensure Merchant wallet exists
        if (!await _walletRepository.ExistsByUserIdAsync(msg.MerchantUserId, ct))
        {
            await _walletRepository.AddAsync(DomainWallet.Create(msg.MerchantUserId, "VND"), ct);
            await _walletRepository.SaveChangesAsync(ct);
        }

        var merchantPayout = Math.Round(msg.TotalAmount * (1m - msg.PlatformFeePercent), 0, MidpointRounding.AwayFromZero);
        var platformFee = msg.TotalAmount - merchantPayout;

        var merchantTx = await _walletRepository.CreditViaProcedureAsync(
            userId: msg.MerchantUserId,
            amount: merchantPayout,
            description: $"Escrow settlement (95%) for order {msg.OrderCode}",
            referenceId: msg.OrderCode,
            referenceType: "MerchantSettlement",
            cancellationToken: ct
        );

        await _publishEndpoint.Publish(new WalletCreditedIntegrationEvent(
            EventId: Guid.NewGuid(),
            OccurredOnUtc: DateTime.UtcNow,
            UserId: msg.MerchantUserId,
            WalletId: merchantTx.WalletId,
            Amount: merchantTx.Amount,
            BalanceBefore: merchantTx.BalanceBefore,
            BalanceAfter: merchantTx.BalanceAfter,
            ReferenceId: msg.OrderCode,
            Description: merchantTx.Description
        ), ct);

        if (platformFee > 0 && msg.MerchantUserId != PlatformAdminUserId)
        {
            if (!await _walletRepository.ExistsByUserIdAsync(PlatformAdminUserId, ct))
            {
                await _walletRepository.AddAsync(DomainWallet.Create(PlatformAdminUserId, "VND"), ct);
                await _walletRepository.SaveChangesAsync(ct);
            }

            var feeTx = await _walletRepository.CreditViaProcedureAsync(
                userId: PlatformAdminUserId,
                amount: platformFee,
                description: $"Platform fee (5%) for order {msg.OrderCode}",
                referenceId: msg.OrderCode,
                referenceType: "PlatformFee",
                cancellationToken: ct
            );

            await _publishEndpoint.Publish(new WalletCreditedIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                UserId: PlatformAdminUserId,
                WalletId: feeTx.WalletId,
                Amount: feeTx.Amount,
                BalanceBefore: feeTx.BalanceBefore,
                BalanceAfter: feeTx.BalanceAfter,
                ReferenceId: msg.OrderCode,
                Description: feeTx.Description
            ), ct);
        }

        _logger.LogInformation(
            "[ESCROW SETTLED] Order {OrderCode}: Merchant {MerchantId} credited {Payout:N0} VND, Platform fee {Fee:N0} VND.",
            msg.OrderCode, msg.MerchantUserId, merchantPayout, platformFee);
    }
}
