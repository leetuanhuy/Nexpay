using BuildingBlocks.Events;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Payment.API.Data;

namespace Payment.API.Consumers;

public class OrderPaymentSucceededConsumer : IConsumer<OrderPaymentSucceededIntegrationEvent>
{
    private readonly PaymentDbContext _context;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<OrderPaymentSucceededConsumer> _logger;

    public OrderPaymentSucceededConsumer(
        PaymentDbContext context,
        IPublishEndpoint publishEndpoint,
        ILogger<OrderPaymentSucceededConsumer> logger)
    {
        _context = context;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<OrderPaymentSucceededIntegrationEvent> context)
    {
        var message = context.Message;

        _logger.LogInformation(
            "Saga Finalizing: Payment succeeded for Order {OrderCode}. Updating status to COMPLETED...",
            message.OrderCode
        );

        var order = await _context.PaymentOrders
            .Include(o => o.Attempts)
            .FirstOrDefaultAsync(o => o.Id == message.OrderId, context.CancellationToken);

        if (order == null)
        {
            _logger.LogError("Payment order {OrderId} not found in database.", message.OrderId);
            return;
        }

        var attempt = order.MarkAsCompleted(message.TransactionId.ToString());
        _context.Entry(attempt).State = EntityState.Added;
        await _context.SaveChangesAsync(context.CancellationToken);

        if (order.CommerceOrderId.HasValue)
        {
            await _publishEndpoint.Publish(new CommerceOrderPaymentSucceededIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                CommerceOrderId: order.CommerceOrderId.Value,
                PaymentOrderId: order.Id,
                PaymentOrderCode: order.OrderCode,
                UserId: order.UserId,
                Amount: order.Amount,
                PaymentMethod: order.PaymentMethod,
                TransactionReference: message.TransactionId.ToString()
            ), context.CancellationToken);
        }

        _logger.LogInformation("Order {OrderCode} marked as COMPLETED successfully.", message.OrderCode);
    }
}
