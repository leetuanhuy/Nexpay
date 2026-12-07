using BuildingBlocks.Events;
using MassTransit;
using Microsoft.Extensions.Logging;
using Wallet.Domain.Repositories;
using DomainWallet = Wallet.Domain.Entities.Wallet;

namespace Wallet.Application.Consumers;

public class OrderRefundApprovedConsumer : IConsumer<OrderRefundApprovedIntegrationEvent>
{
    private readonly IWalletRepository _walletRepository;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<OrderRefundApprovedConsumer> _logger;

    public OrderRefundApprovedConsumer(
        IWalletRepository walletRepository,
        IPublishEndpoint publishEndpoint,
        ILogger<OrderRefundApprovedConsumer> logger)
    {
        _walletRepository = walletRepository;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<OrderRefundApprovedIntegrationEvent> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;

        if (!await _walletRepository.ExistsByUserIdAsync(msg.CustomerUserId, ct))
        {
            await _walletRepository.AddAsync(DomainWallet.Create(msg.CustomerUserId, "VND"), ct);
            await _walletRepository.SaveChangesAsync(ct);
        }

        var tx = await _walletRepository.CreditViaProcedureAsync(
            userId: msg.CustomerUserId,
            amount: msg.TotalAmount,
            description: $"Refund for order {msg.OrderCode}",
            referenceId: msg.OrderCode,
            referenceType: "Refund",
            cancellationToken: ct
        );

        await _publishEndpoint.Publish(new WalletCreditedIntegrationEvent(
            EventId: Guid.NewGuid(),
            OccurredOnUtc: DateTime.UtcNow,
            UserId: msg.CustomerUserId,
            WalletId: tx.WalletId,
            Amount: tx.Amount,
            BalanceBefore: tx.BalanceBefore,
            BalanceAfter: tx.BalanceAfter,
            ReferenceId: msg.OrderCode,
            Description: tx.Description
        ), ct);

        _logger.LogInformation(
            "[REFUND CREDITED] Order {OrderCode}: User {UserId} refunded {Amount:N0} VND.",
            msg.OrderCode, msg.CustomerUserId, msg.TotalAmount);
    }
}
