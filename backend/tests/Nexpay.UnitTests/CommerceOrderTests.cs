using Order.API.Entities;

namespace Nexpay.UnitTests;

public class CommerceOrderTests
{
    private static CommerceOrder CreateSampleOrder()
    {
        return CommerceOrder.Create(
            userId: Guid.NewGuid(),
            merchantId: Guid.NewGuid(),
            items: new[]
            {
                ("prod-1", "Mechanical Keyboard", 1_500_000m, 2)
            });
    }

    [Fact]
    public void Create_ShouldInitializeOrderWithAwaitingPaymentAndTotal()
    {
        var order = CreateSampleOrder();

        Assert.Equal(3_000_000m, order.TotalAmount);
        Assert.Equal("AwaitingPayment", order.Status);
        Assert.Equal("Unfulfilled", order.FulfillmentStatus);
        Assert.Equal("None", order.SettlementStatus);
        Assert.Equal("None", order.RefundStatus);
        Assert.Single(order.Items);
    }

    [Fact]
    public void MarkAsPaid_ShouldSetPendingSettlement()
    {
        var order = CreateSampleOrder();
        var paymentId = Guid.NewGuid();

        order.MarkAsPaid(paymentId, "Wallet");

        Assert.Equal("Paid", order.Status);
        Assert.Equal("PendingSettlement", order.SettlementStatus);
        Assert.Equal(paymentId, order.PaymentOrderId);
        Assert.Equal("Wallet", order.PaymentMethod);
    }

    [Fact]
    public void TryUpdateFulfillment_ShouldRejectUnpaidOrder_AndAllowDeliveredWhenPaid()
    {
        var order = CreateSampleOrder();

        var unpaidOk = order.TryUpdateFulfillment("Delivered", out var unpaidErr);
        Assert.False(unpaidOk);
        Assert.NotNull(unpaidErr);

        order.MarkAsPaid(Guid.NewGuid(), "VietQR");
        var paidOk = order.TryUpdateFulfillment("Delivered", out var paidErr);

        Assert.True(paidOk);
        Assert.Null(paidErr);
        Assert.Equal("Delivered", order.FulfillmentStatus);
    }

    [Fact]
    public void TryRequestRefund_ShouldBlockAfterSettlement_AndAllowBeforeSettlement()
    {
        var order = CreateSampleOrder();
        order.MarkAsPaid(Guid.NewGuid(), "VNPAY");

        var reqOk = order.TryRequestRefund("Wrong item", out var reqErr);
        Assert.True(reqOk);
        Assert.Null(reqErr);
        Assert.Equal("Requested", order.RefundStatus);

        var resolveOk = order.TryResolveRefund(approve: true, note: "Approved by seller", out var resolveErr);
        Assert.True(resolveOk);
        Assert.Null(resolveErr);
        Assert.Equal("Approved", order.RefundStatus);
        Assert.Equal("Cancelled", order.Status);
        Assert.Equal("Refunded", order.SettlementStatus);
    }

    [Fact]
    public void TryRequestRefund_ShouldFailWhenAlreadySettled()
    {
        var order = CreateSampleOrder();
        order.MarkAsPaid(Guid.NewGuid(), "Wallet");
        order.MarkSettled();

        var ok = order.TryRequestRefund("Late request", out var err);

        Assert.False(ok);
        Assert.NotNull(err);
    }
}
