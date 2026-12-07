using BuildingBlocks.Events;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Order.API.Data;

namespace Order.API.Consumers;

public class CommerceOrderPaymentSucceededConsumer : IConsumer<CommerceOrderPaymentSucceededIntegrationEvent>
{
    private readonly OrderDbContext _context;
    private readonly ILogger<CommerceOrderPaymentSucceededConsumer> _logger;

    public CommerceOrderPaymentSucceededConsumer(
        OrderDbContext context,
        ILogger<CommerceOrderPaymentSucceededConsumer> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<CommerceOrderPaymentSucceededIntegrationEvent> context)
    {
        var msg = context.Message;
        var order = await _context.CommerceOrders
            .FirstOrDefaultAsync(o => o.Id == msg.CommerceOrderId, context.CancellationToken);

        if (order == null)
        {
            _logger.LogWarning("[ORDER] CommerceOrder {CommerceOrderId} not found for payment {PaymentOrderCode}.", msg.CommerceOrderId, msg.PaymentOrderCode);
            return;
        }

        order.MarkAsPaid(msg.PaymentOrderId, msg.PaymentMethod);
        await _context.SaveChangesAsync(context.CancellationToken);

        _logger.LogInformation(
            "[ORDER PAID] CommerceOrder {OrderCode} marked as Paid via {Method} (PaymentOrder {PaymentOrderCode}).",
            order.OrderCode, msg.PaymentMethod, msg.PaymentOrderCode);
    }
}
