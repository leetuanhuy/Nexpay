using BuildingBlocks.Events;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Payment.API.Data;

namespace Payment.API.Consumers;

public class OrderPaymentFailedConsumer : IConsumer<OrderPaymentFailedIntegrationEvent>
{
    private readonly PaymentDbContext _context;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<OrderPaymentFailedConsumer> _logger;

    public OrderPaymentFailedConsumer(
        PaymentDbContext context,
        IPublishEndpoint publishEndpoint,
        ILogger<OrderPaymentFailedConsumer> logger)
    {
        _context = context;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<OrderPaymentFailedIntegrationEvent> context)
    {
        var message = context.Message;

        _logger.LogWarning(
            "Saga Finalizing: Payment failed for Order {OrderCode}, Reason: {Reason}. Updating status to FAILED...",
            message.OrderCode,
            message.Reason
        );

        var order = await _context.PaymentOrders
            .Include(o => o.Attempts)
            .FirstOrDefaultAsync(o => o.Id == message.OrderId, context.CancellationToken);

        if (order == null)
        {
            _logger.LogError("Payment order {OrderId} not found in database.", message.OrderId);
            return;
        }

        var attempt = order.MarkAsFailed(message.Reason);
        _context.Entry(attempt).State = EntityState.Added;
        await _context.SaveChangesAsync(context.CancellationToken);

        if (order.CommerceOrderId.HasValue)
        {
            await _publishEndpoint.Publish(new CommerceOrderPaymentFailedIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                CommerceOrderId: order.CommerceOrderId.Value,
                PaymentOrderId: order.Id,
                PaymentOrderCode: order.OrderCode,
                UserId: order.UserId,
                Amount: order.Amount,
                Reason: message.Reason
            ), context.CancellationToken);
        }

        _logger.LogInformation("Order {OrderCode} marked as FAILED successfully.", message.OrderCode);
    }
}
