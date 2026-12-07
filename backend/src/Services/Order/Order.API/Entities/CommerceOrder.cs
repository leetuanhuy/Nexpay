namespace Order.API.Entities;

public class CommerceOrder
{
    public Guid Id { get; private set; }
    public string OrderCode { get; private set; } = null!;
    public Guid UserId { get; private set; }
    public Guid? MerchantId { get; private set; }
    public decimal TotalAmount { get; private set; }
    public string Currency { get; private set; } = "VND";
    public string Status { get; private set; } = "AwaitingPayment"; // AwaitingPayment, Paid, PaymentFailed, Cancelled
    public string FulfillmentStatus { get; private set; } = "Unfulfilled"; // Unfulfilled, Preparing, Shipping, Delivered
    public string SettlementStatus { get; private set; } = "None"; // None, PendingSettlement, Settled, Refunded
    public string RefundStatus { get; private set; } = "None"; // None, Requested, Approved, Rejected
    public string? RefundReason { get; private set; }
    public Guid? PaymentOrderId { get; private set; }
    public string? PaymentMethod { get; private set; }
    public string? FailureReason { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private readonly List<CommerceOrderItem> _items = new();
    public IReadOnlyCollection<CommerceOrderItem> Items => _items.AsReadOnly();

    private CommerceOrder() { }

    public static CommerceOrder Create(
        Guid userId,
        Guid? merchantId,
        IEnumerable<(string ProductId, string ProductName, decimal UnitPrice, int Quantity)> items,
        string currency = "VND")
    {
        var orderId = Guid.NewGuid();
        var randomSuffix = Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var orderCode = $"SHOP-{DateTime.UtcNow:yyMMdd}-{randomSuffix}";

        var order = new CommerceOrder
        {
            Id = orderId,
            OrderCode = orderCode,
            UserId = userId,
            MerchantId = merchantId,
            Currency = currency,
            Status = "AwaitingPayment",
            FulfillmentStatus = "Unfulfilled",
            SettlementStatus = "None",
            RefundStatus = "None",
            CreatedAtUtc = DateTime.UtcNow
        };

        decimal total = 0;
        foreach (var item in items)
        {
            var line = CommerceOrderItem.Create(orderId, item.ProductId, item.ProductName, item.UnitPrice, item.Quantity);
            order._items.Add(line);
            total += line.LineTotal;
        }

        order.TotalAmount = total;
        return order;
    }

    public void MarkAsPaid(Guid paymentOrderId, string paymentMethod)
    {
        if (Status == "Paid") return;
        Status = "Paid";
        SettlementStatus = "PendingSettlement";
        PaymentOrderId = paymentOrderId;
        PaymentMethod = paymentMethod;
        FailureReason = null;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkAsPaymentFailed(Guid paymentOrderId, string reason)
    {
        if (Status == "Paid") return;
        Status = "PaymentFailed";
        PaymentOrderId = paymentOrderId;
        FailureReason = reason;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public bool TryCancel(out string? error)
    {
        if (Status == "Paid")
        {
            error = "Paid orders cannot be cancelled directly. Please submit a refund request.";
            return false;
        }
        if (Status == "Cancelled")
        {
            error = "Order is already cancelled.";
            return false;
        }

        Status = "Cancelled";
        UpdatedAtUtc = DateTime.UtcNow;
        error = null;
        return true;
    }

    public bool TryUpdateFulfillment(string newStatus, out string? error)
    {
        if (Status != "Paid")
        {
            error = "Fulfillment can only be updated for paid orders.";
            return false;
        }
        if (RefundStatus == "Approved")
        {
            error = "Order has been refunded.";
            return false;
        }
        var allowed = new[] { "Unfulfilled", "Preparing", "Shipping", "Delivered" };
        if (!allowed.Contains(newStatus))
        {
            error = "Invalid fulfillment status.";
            return false;
        }
        FulfillmentStatus = newStatus;
        UpdatedAtUtc = DateTime.UtcNow;
        error = null;
        return true;
    }

    public void MarkSettled()
    {
        SettlementStatus = "Settled";
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public bool TryRequestRefund(string reason, out string? error)
    {
        if (Status != "Paid")
        {
            error = "Only paid orders can be refunded.";
            return false;
        }
        if (SettlementStatus == "Settled")
        {
            error = "Order has already been settled to the merchant.";
            return false;
        }
        if (RefundStatus == "Requested" || RefundStatus == "Approved")
        {
            error = $"Refund is already {RefundStatus}.";
            return false;
        }
        if (string.IsNullOrWhiteSpace(reason))
        {
            error = "Please provide a reason for the refund request.";
            return false;
        }

        RefundStatus = "Requested";
        RefundReason = reason.Trim();
        UpdatedAtUtc = DateTime.UtcNow;
        error = null;
        return true;
    }

    public bool TryResolveRefund(bool approve, string? note, out string? error)
    {
        if (RefundStatus != "Requested")
        {
            error = "Order does not have a pending refund request.";
            return false;
        }

        if (approve)
        {
            RefundStatus = "Approved";
            Status = "Cancelled";
            SettlementStatus = "Refunded";
        }
        else
        {
            RefundStatus = "Rejected";
            if (!string.IsNullOrWhiteSpace(note))
            {
                RefundReason = $"{RefundReason} (Rejected: {note.Trim()})";
            }
        }

        UpdatedAtUtc = DateTime.UtcNow;
        error = null;
        return true;
    }
}
