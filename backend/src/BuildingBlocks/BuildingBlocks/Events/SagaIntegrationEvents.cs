namespace BuildingBlocks.Events;

public record OrderCreatedIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid UserId,
    decimal Amount,
    string Currency,
    string? Description
) : IIntegrationEvent;

public record OrderPaymentSucceededIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid UserId,
    decimal Amount,
    Guid TransactionId
) : IIntegrationEvent;

public record OrderPaymentFailedIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid UserId,
    decimal Amount,
    string Reason
) : IIntegrationEvent;

public record TopUpPaymentCompletedIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid UserId,
    decimal Amount,
    string Currency,
    string PaymentMethod,
    string? ExternalTransactionId
) : IIntegrationEvent;

public record CommerceOrderPaymentSucceededIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid CommerceOrderId,
    Guid PaymentOrderId,
    string PaymentOrderCode,
    Guid UserId,
    decimal Amount,
    string PaymentMethod,
    string? TransactionReference
) : IIntegrationEvent;

public record CommerceOrderPaymentFailedIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid CommerceOrderId,
    Guid PaymentOrderId,
    string PaymentOrderCode,
    Guid UserId,
    decimal Amount,
    string Reason
) : IIntegrationEvent;

public record OrderDeliveredIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid CustomerUserId,
    Guid MerchantUserId,
    decimal TotalAmount,
    decimal PlatformFeePercent
) : IIntegrationEvent;

public record OrderRefundApprovedIntegrationEvent(
    Guid EventId,
    DateTime OccurredOnUtc,
    Guid OrderId,
    string OrderCode,
    Guid CustomerUserId,
    decimal TotalAmount,
    string Reason
) : IIntegrationEvent;
