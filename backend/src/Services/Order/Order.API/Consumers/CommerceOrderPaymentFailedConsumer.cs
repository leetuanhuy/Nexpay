using BuildingBlocks.Events;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Order.API.Data;

namespace Order.API.Consumers;

public class CommerceOrderPaymentFailedConsumer : IConsumer<CommerceOrderPaymentFailedIntegrationEvent>
{
    private readonly OrderDbContext _context;
    private readonly ILogger<CommerceOrderPaymentFailedConsumer> _logger;

    public CommerceOrderPaymentFailedConsumer(
        OrderDbContext context,
        ILogger<CommerceOrderPaymentFailedConsumer> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<CommerceOrderPaymentFailedIntegrationEvent> context)
    {
        var msg = context.Message;
        var order = await _context.CommerceOrders
            .FirstOrDefaultAsync(o => o.Id == msg.CommerceOrderId, context.CancellationToken);

        if (order == null)
        {
            _logger.LogWarning("[ORDER] CommerceOrder {CommerceOrderId} not found for failed payment {PaymentOrderCode}.", msg.CommerceOrderId, msg.PaymentOrderCode);
            return;
        }

        order.MarkAsPaymentFailed(msg.PaymentOrderId, msg.Reason);
        await _context.SaveChangesAsync(context.CancellationToken);

        _logger.LogWarning(
            "[ORDER PAYMENT FAILED] CommerceOrder {OrderCode} marked as PaymentFailed: {Reason}",
            order.OrderCode, msg.Reason);
    }
}
