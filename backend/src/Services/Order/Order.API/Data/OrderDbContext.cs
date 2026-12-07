using Microsoft.EntityFrameworkCore;
using Order.API.Entities;

namespace Order.API.Data;

public class OrderDbContext : DbContext
{
    public OrderDbContext(DbContextOptions<OrderDbContext> options) : base(options)
    {
    }

    public DbSet<CommerceOrder> CommerceOrders => Set<CommerceOrder>();
    public DbSet<CommerceOrderItem> CommerceOrderItems => Set<CommerceOrderItem>();
    public DbSet<Product> Products => Set<Product>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Product>(builder =>
        {
            builder.ToTable("Products");
            builder.HasKey(p => p.Id);
            builder.Property(p => p.Id).HasMaxLength(100);
            builder.Property(p => p.MerchantId);
            builder.Property(p => p.Name).HasMaxLength(250).IsRequired();
            builder.Property(p => p.Category).HasMaxLength(100).IsRequired();
            builder.Property(p => p.Description).HasMaxLength(1000).IsRequired();
            builder.Property(p => p.Price).HasPrecision(18, 4).IsRequired();
            builder.Property(p => p.Stock).IsRequired();
            builder.Property(p => p.ImageUrl).HasMaxLength(1000);
            builder.Property(p => p.IsActive).IsRequired();
            builder.Property(p => p.CreatedAtUtc).IsRequired();
            builder.Property(p => p.UpdatedAtUtc);
        });

        modelBuilder.Entity<CommerceOrder>(builder =>
        {
            builder.ToTable("CommerceOrders");
            builder.HasKey(o => o.Id);
            builder.Property(o => o.Id).ValueGeneratedNever();

            builder.Property(o => o.OrderCode).HasMaxLength(50).IsRequired();
            builder.HasIndex(o => o.OrderCode).IsUnique();

            builder.Property(o => o.UserId).IsRequired();
            builder.HasIndex(o => o.UserId);
            builder.Property(o => o.MerchantId);

            builder.Property(o => o.TotalAmount).HasPrecision(18, 4).IsRequired();
            builder.Property(o => o.Currency).HasMaxLength(3).IsRequired();
            builder.Property(o => o.Status).HasMaxLength(50).IsRequired();
            builder.Property(o => o.FulfillmentStatus).HasMaxLength(50).IsRequired();
            builder.Property(o => o.SettlementStatus).HasMaxLength(50).IsRequired();
            builder.Property(o => o.RefundStatus).HasMaxLength(50).IsRequired();
            builder.Property(o => o.RefundReason).HasMaxLength(500);
            builder.Property(o => o.PaymentOrderId);
            builder.Property(o => o.PaymentMethod).HasMaxLength(50);
            builder.Property(o => o.FailureReason).HasMaxLength(500);
            builder.Property(o => o.CreatedAtUtc).IsRequired();
            builder.Property(o => o.UpdatedAtUtc);

            builder.HasMany(o => o.Items)
                   .WithOne(i => i.CommerceOrder)
                   .HasForeignKey(i => i.CommerceOrderId)
                   .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CommerceOrderItem>(builder =>
        {
            builder.ToTable("CommerceOrderItems");
            builder.HasKey(i => i.Id);
            builder.Property(i => i.Id).ValueGeneratedNever();

            builder.Property(i => i.ProductId).HasMaxLength(100).IsRequired();
            builder.Property(i => i.ProductName).HasMaxLength(250).IsRequired();
            builder.Property(i => i.UnitPrice).HasPrecision(18, 4).IsRequired();
            builder.Property(i => i.Quantity).IsRequired();
            builder.Property(i => i.LineTotal).HasPrecision(18, 4).IsRequired();

            builder.HasIndex(i => i.CommerceOrderId);
        });
    }
}
