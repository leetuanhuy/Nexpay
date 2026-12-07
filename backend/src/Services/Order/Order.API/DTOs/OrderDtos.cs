namespace Order.API.DTOs;

public record CatalogProductDto(
    string Id,
    Guid? MerchantId,
    string Name,
    string Category,
    string Description,
    decimal Price,
    int Stock,
    string? ImageUrl,
    bool IsActive
);

public record CreateProductRequest(
    string Name,
    string Category,
    string Description,
    decimal Price,
    int Stock,
    string? ImageUrl = null
);

public record UpdateProductRequest(
    string? Name = null,
    string? Category = null,
    string? Description = null,
    decimal? Price = null,
    int? Stock = null,
    string? ImageUrl = null,
    bool? IsActive = null
);

public record UpdateFulfillmentRequest(
    string FulfillmentStatus
);

public record RefundRequestDto(
    string Reason
);

public record ResolveRefundRequestDto(
    bool Approve,
    string? Note = null
);

public record CreateOrderItemRequest(
    string ProductId,
    int Quantity
);

public record CreateOrderRequest(
    IReadOnlyCollection<CreateOrderItemRequest> Items,
    string Currency = "VND"
);

public record CommerceOrderItemDto(
    Guid Id,
    string ProductId,
    string ProductName,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal
);

public record CommerceOrderDto(
    Guid Id,
    string OrderCode,
    Guid UserId,
    Guid? MerchantId,
    decimal TotalAmount,
    string Currency,
    string Status,
    string FulfillmentStatus,
    string SettlementStatus,
    string RefundStatus,
    string? RefundReason,
    Guid? PaymentOrderId,
    string? PaymentMethod,
    string? FailureReason,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    IReadOnlyCollection<CommerceOrderItemDto> Items
);
