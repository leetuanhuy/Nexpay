namespace Order.API.Entities;

public class Product
{
    public string Id { get; private set; } = null!;
    public Guid? MerchantId { get; private set; }
    public string Name { get; private set; } = null!;
    public string Category { get; private set; } = null!;
    public string Description { get; private set; } = null!;
    public decimal Price { get; private set; }
    public int Stock { get; private set; }
    public string? ImageUrl { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Product() { }

    public static Product Create(
        Guid? merchantId,
        string name,
        string category,
        string description,
        decimal price,
        int stock,
        string? imageUrl = null)
    {
        var slug = Guid.NewGuid().ToString("N")[..8];
        return new Product
        {
            Id = $"prod-{slug}",
            MerchantId = merchantId,
            Name = name.Trim(),
            Category = category.Trim(),
            Description = description.Trim(),
            Price = price,
            Stock = stock,
            ImageUrl = imageUrl?.Trim(),
            IsActive = true,
            CreatedAtUtc = DateTime.UtcNow
        };
    }

    public void Update(string? name, string? category, string? description, decimal? price, int? stock, string? imageUrl, bool? isActive)
    {
        if (!string.IsNullOrWhiteSpace(name)) Name = name.Trim();
        if (!string.IsNullOrWhiteSpace(category)) Category = category.Trim();
        if (!string.IsNullOrWhiteSpace(description)) Description = description.Trim();
        if (price.HasValue && price.Value > 0) Price = price.Value;
        if (stock.HasValue && stock.Value >= 0) Stock = stock.Value;
        if (imageUrl != null) ImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim();
        if (isActive.HasValue) IsActive = isActive.Value;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public bool TryReserveStock(int quantity)
    {
        if (Stock < quantity) return false;
        Stock -= quantity;
        UpdatedAtUtc = DateTime.UtcNow;
        return true;
    }

    public void RestoreStock(int quantity)
    {
        Stock += quantity;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}
