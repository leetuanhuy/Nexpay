namespace Order.API.Entities;

public class CommerceOrderItem
{
    public Guid Id { get; private set; }
    public Guid CommerceOrderId { get; private set; }
    public string ProductId { get; private set; } = null!;
    public string ProductName { get; private set; } = null!;
    public decimal UnitPrice { get; private set; }
    public int Quantity { get; private set; }
    public decimal LineTotal { get; private set; }

    public CommerceOrder CommerceOrder { get; private set; } = null!;

    private CommerceOrderItem() { }

    public static CommerceOrderItem Create(
        Guid commerceOrderId,
        string productId,
        string productName,
        decimal unitPrice,
        int quantity)
    {
        return new CommerceOrderItem
        {
            Id = Guid.NewGuid(),
            CommerceOrderId = commerceOrderId,
            ProductId = productId,
            ProductName = productName,
            UnitPrice = unitPrice,
            Quantity = quantity,
            LineTotal = unitPrice * quantity
        };
    }
}
