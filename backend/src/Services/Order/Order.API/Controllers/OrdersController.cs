using System.Security.Claims;
using BuildingBlocks.Events;
using MassTransit;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Order.API.Data;
using Order.API.DTOs;
using Order.API.Entities;

namespace Order.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private static readonly Guid DefaultDemoMerchantId = Guid.Parse("FE877A0E-8261-4510-BFB9-E5A882F59699");
    private const decimal PlatformFeePercent = 0.05m;

    private readonly OrderDbContext _context;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<OrdersController> _logger;

    public OrdersController(
        OrderDbContext context,
        IPublishEndpoint publishEndpoint,
        ILogger<OrdersController> logger)
    {
        _context = context;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    private Guid CurrentUserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                ?? User.FindFirst("sub")?.Value;

            if (Guid.TryParse(claim, out var userId))
                return userId;

            throw new UnauthorizedAccessException("User identifier claim is missing or invalid in JWT token.");
        }
    }

    private string CurrentUserRole =>
        User.FindFirst(ClaimTypes.Role)?.Value ?? User.FindFirst("role")?.Value ?? "Customer";

    [AllowAnonymous]
    [HttpGet("catalog")]
    public async Task<IActionResult> GetCatalog(CancellationToken ct)
    {
        var products = await _context.Products
            .AsNoTracking()
            .Where(p => p.IsActive)
            .OrderByDescending(p => p.CreatedAtUtc)
            .Select(p => MapProductToDto(p))
            .ToListAsync(ct);

        return Ok(products);
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest request, CancellationToken ct)
    {
        if (request.Items == null || request.Items.Count == 0)
        {
            return BadRequest(new { error = "At least one item is required to place an order." });
        }

        var productIds = request.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await _context.Products
            .Where(p => productIds.Contains(p.Id) && p.IsActive)
            .ToDictionaryAsync(p => p.Id, ct);

        var resolvedItems = new List<(string ProductId, string ProductName, decimal UnitPrice, int Quantity)>();
        Guid? orderMerchantId = null;

        foreach (var reqItem in request.Items)
        {
            if (reqItem.Quantity <= 0 || reqItem.Quantity > 99)
            {
                return BadRequest(new { error = $"Invalid quantity for product '{reqItem.ProductId}'." });
            }

            if (!products.TryGetValue(reqItem.ProductId, out var product))
            {
                return BadRequest(new { error = $"Product '{reqItem.ProductId}' not found or unavailable." });
            }

            if (!product.TryReserveStock(reqItem.Quantity))
            {
                return BadRequest(new { error = $"Insufficient stock for '{product.Name}'. Available: {product.Stock}." });
            }

            orderMerchantId ??= product.MerchantId;
            resolvedItems.Add((product.Id, product.Name, product.Price, reqItem.Quantity));
        }

        var order = CommerceOrder.Create(
            userId: CurrentUserId,
            merchantId: orderMerchantId ?? DefaultDemoMerchantId,
            items: resolvedItems,
            currency: string.IsNullOrWhiteSpace(request.Currency) ? "VND" : request.Currency.ToUpperInvariant()
        );

        await _context.CommerceOrders.AddAsync(order, ct);
        await _context.SaveChangesAsync(ct);

        _logger.LogInformation(
            "[ORDER CREATED] CommerceOrder {OrderCode} created for User {UserId}. Total: {Total:N0} {Currency}.",
            order.OrderCode, order.UserId, order.TotalAmount, order.Currency);

        return CreatedAtAction(nameof(GetOrderById), new { orderId = order.Id }, MapToDto(order));
    }

    [HttpGet("my-orders")]
    public async Task<IActionResult> GetMyOrders([FromQuery] int limit = 50, CancellationToken ct = default)
    {
        var orders = await _context.CommerceOrders
            .Include(o => o.Items)
            .Where(o => o.UserId == CurrentUserId)
            .OrderByDescending(o => o.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        return Ok(orders.Select(MapToDto).ToList());
    }

    [HttpGet("{orderId:guid}")]
    public async Task<IActionResult> GetOrderById(Guid orderId, CancellationToken ct)
    {
        var order = await _context.CommerceOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

        if (order == null)
            return NotFound(new { error = $"Order '{orderId}' not found." });

        if (order.UserId != CurrentUserId && CurrentUserRole != "Admin")
            return Forbid();

        return Ok(MapToDto(order));
    }

    [HttpPost("{orderId:guid}/cancel")]
    public async Task<IActionResult> CancelOrder(Guid orderId, CancellationToken ct)
    {
        var order = await _context.CommerceOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

        if (order == null)
            return NotFound(new { error = $"Order '{orderId}' not found." });

        if (order.UserId != CurrentUserId)
            return Forbid();

        if (!order.TryCancel(out var error))
            return BadRequest(new { error });

        await RestoreOrderStockAsync(order, ct);
        await _context.SaveChangesAsync(ct);
        return Ok(MapToDto(order));
    }

    /// <summary>
    /// Customer requests a refund for a Paid order (before Escrow settlement)
    /// </summary>
    [HttpPost("{orderId:guid}/refund-request")]
    public async Task<IActionResult> RequestRefund(Guid orderId, [FromBody] RefundRequestDto request, CancellationToken ct)
    {
        var order = await _context.CommerceOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

        if (order == null)
            return NotFound(new { error = $"Order '{orderId}' not found." });

        if (order.UserId != CurrentUserId)
            return Forbid();

        if (!order.TryRequestRefund(request.Reason, out var error))
            return BadRequest(new { error });

        await _context.SaveChangesAsync(ct);
        return Ok(MapToDto(order));
    }

    // =========================================================================
    // SELLER STUDIO ENDPOINTS (Merchant & Admin)
    // =========================================================================

    [Authorize(Roles = "Merchant,Admin")]
    [HttpGet("seller/products")]
    public async Task<IActionResult> GetSellerProducts(CancellationToken ct)
    {
        var query = _context.Products.AsNoTracking();
        if (CurrentUserRole != "Admin")
        {
            query = query.Where(p => p.MerchantId == CurrentUserId);
        }

        var products = await query
            .OrderByDescending(p => p.CreatedAtUtc)
            .Select(p => MapProductToDto(p))
            .ToListAsync(ct);

        return Ok(products);
    }

    [Authorize(Roles = "Merchant,Admin")]
    [HttpPost("seller/products")]
    public async Task<IActionResult> CreateProduct([FromBody] CreateProductRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || request.Price <= 0 || request.Stock < 0)
        {
            return BadRequest(new { error = "Valid product name, positive price, and non-negative stock are required." });
        }

        var product = Product.Create(
            merchantId: CurrentUserId,
            name: request.Name,
            category: string.IsNullOrWhiteSpace(request.Category) ? "Electronics" : request.Category,
            description: request.Description ?? "",
            price: request.Price,
            stock: request.Stock,
            imageUrl: request.ImageUrl
        );

        await _context.Products.AddAsync(product, ct);
        await _context.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetCatalog), MapProductToDto(product));
    }

    [Authorize(Roles = "Merchant,Admin")]
    [HttpPut("seller/products/{productId}")]
    public async Task<IActionResult> UpdateProduct(string productId, [FromBody] UpdateProductRequest request, CancellationToken ct)
    {
        var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == productId, ct);
        if (product == null)
            return NotFound(new { error = "Product not found." });

        if (CurrentUserRole != "Admin" && product.MerchantId != CurrentUserId)
            return Forbid();

        product.Update(
            request.Name,
            request.Category,
            request.Description,
            request.Price,
            request.Stock,
            request.ImageUrl,
            request.IsActive
        );

        await _context.SaveChangesAsync(ct);
        return Ok(MapProductToDto(product));
    }

    [Authorize(Roles = "Merchant,Admin")]
    [HttpGet("seller/orders")]
    public async Task<IActionResult> GetSellerOrders(CancellationToken ct)
    {
        IQueryable<CommerceOrder> query = _context.CommerceOrders.Include(o => o.Items);

        if (CurrentUserRole != "Admin")
        {
            var myProductIds = await _context.Products
                .Where(p => p.MerchantId == CurrentUserId)
                .Select(p => p.Id)
                .ToListAsync(ct);

            query = query.Where(o =>
                o.MerchantId == CurrentUserId ||
                o.Items.Any(i => myProductIds.Contains(i.ProductId)));
        }

        var orders = await query
            .OrderByDescending(o => o.CreatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        return Ok(orders.Select(MapToDto).ToList());
    }

    /// <summary>
    /// Updates fulfillment status. When marked Delivered on a PendingSettlement order,
    /// releases Escrow (95% to Merchant, 5% Platform fee) via OrderDeliveredIntegrationEvent.
    /// </summary>
    [Authorize(Roles = "Merchant,Admin")]
    [HttpPut("seller/orders/{orderId:guid}/fulfillment")]
    public async Task<IActionResult> UpdateOrderFulfillment(
        Guid orderId,
        [FromBody] UpdateFulfillmentRequest request,
        CancellationToken ct)
    {
        var order = await _context.CommerceOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

        if (order == null)
            return NotFound(new { error = "Order not found." });

        if (!order.TryUpdateFulfillment(request.FulfillmentStatus, out var error))
            return BadRequest(new { error });

        var shouldSettleEscrow =
            request.FulfillmentStatus == "Delivered" &&
            order.SettlementStatus == "PendingSettlement";

        if (shouldSettleEscrow)
        {
            order.MarkSettled();
        }

        await _context.SaveChangesAsync(ct);

        if (shouldSettleEscrow)
        {
            var merchantId = order.MerchantId ?? DefaultDemoMerchantId;
            await _publishEndpoint.Publish(new OrderDeliveredIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                OrderId: order.Id,
                OrderCode: order.OrderCode,
                CustomerUserId: order.UserId,
                MerchantUserId: merchantId,
                TotalAmount: order.TotalAmount,
                PlatformFeePercent: PlatformFeePercent
            ), ct);

            _logger.LogInformation(
                "[ESCROW SETTLEMENT] Order {OrderCode} delivered. Dispatched 95% payout to Merchant {MerchantId}.",
                order.OrderCode, merchantId);
        }

        return Ok(MapToDto(order));
    }

    /// <summary>
    /// Merchant or Admin approves/rejects a customer refund request.
    /// Approval restores stock and dispatches OrderRefundApprovedIntegrationEvent to Wallet.API.
    /// </summary>
    [Authorize(Roles = "Merchant,Admin")]
    [HttpPut("seller/orders/{orderId:guid}/refund")]
    public async Task<IActionResult> ResolveRefund(
        Guid orderId,
        [FromBody] ResolveRefundRequestDto request,
        CancellationToken ct)
    {
        var order = await _context.CommerceOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

        if (order == null)
            return NotFound(new { error = "Order not found." });

        if (!order.TryResolveRefund(request.Approve, request.Note, out var error))
            return BadRequest(new { error });

        if (request.Approve)
        {
            await RestoreOrderStockAsync(order, ct);
        }

        await _context.SaveChangesAsync(ct);

        if (request.Approve)
        {
            await _publishEndpoint.Publish(new OrderRefundApprovedIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                OrderId: order.Id,
                OrderCode: order.OrderCode,
                CustomerUserId: order.UserId,
                TotalAmount: order.TotalAmount,
                Reason: order.RefundReason ?? "Approved order refund"
            ), ct);

            _logger.LogInformation(
                "[REFUND APPROVED] Order {OrderCode} refunded ({Amount:N0} VND) to User {UserId}.",
                order.OrderCode, order.TotalAmount, order.UserId);
        }

        return Ok(MapToDto(order));
    }

    private async Task RestoreOrderStockAsync(CommerceOrder order, CancellationToken ct)
    {
        var productIds = order.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await _context.Products
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        foreach (var item in order.Items)
        {
            if (products.TryGetValue(item.ProductId, out var product))
            {
                product.RestoreStock(item.Quantity);
            }
        }
    }

    private static CatalogProductDto MapProductToDto(Product p) =>
        new(p.Id, p.MerchantId, p.Name, p.Category, p.Description, p.Price, p.Stock, p.ImageUrl, p.IsActive);

    private static CommerceOrderDto MapToDto(CommerceOrder order)
    {
        return new CommerceOrderDto(
            order.Id,
            order.OrderCode,
            order.UserId,
            order.MerchantId,
            order.TotalAmount,
            order.Currency,
            order.Status,
            order.FulfillmentStatus,
            order.SettlementStatus,
            order.RefundStatus,
            order.RefundReason,
            order.PaymentOrderId,
            order.PaymentMethod,
            order.FailureReason,
            order.CreatedAtUtc,
            order.UpdatedAtUtc,
            order.Items.Select(i => new CommerceOrderItemDto(
                i.Id,
                i.ProductId,
                i.ProductName,
                i.UnitPrice,
                i.Quantity,
                i.LineTotal
            )).ToList()
        );
    }
}
