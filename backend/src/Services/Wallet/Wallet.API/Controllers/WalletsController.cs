using System.Security.Claims;
using BuildingBlocks.Events;
using MassTransit;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Wallet.Application.Commands.CreateWallet;
using Wallet.Application.Commands.CreditWallet;
using Wallet.Application.Commands.DebitWallet;
using Wallet.Application.Commands.TransferWallet;
using Wallet.Application.DTOs;
using Wallet.Application.Queries.GetTransactions;
using Wallet.Application.Queries.GetWalletByUserId;
using Wallet.Domain.Entities;
using Wallet.Infrastructure.Persistence;

namespace Wallet.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class WalletsController : ControllerBase
{
    private readonly ISender _sender;
    private readonly WalletDbContext _dbContext;
    private readonly IPublishEndpoint _publishEndpoint;

    public WalletsController(ISender sender, WalletDbContext dbContext, IPublishEndpoint publishEndpoint)
    {
        _sender = sender;
        _dbContext = dbContext;
        _publishEndpoint = publishEndpoint;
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

    /// <summary>
    /// Gets current authenticated user's wallet and balance
    /// </summary>
    [HttpGet("me")]
    public async Task<IActionResult> GetMyWallet(CancellationToken ct)
    {
        var query = new GetWalletByUserIdQuery(CurrentUserId);
        var result = await _sender.Send(query, ct);

        if (result.IsFailure)
        {
            // Auto-provision wallet for seeded or legacy users without a wallet row yet
            var created = await _sender.Send(new CreateWalletCommand(CurrentUserId, "VND"), ct);
            if (created.IsFailure)
                return NotFound(new { error = result.Error });
            return Ok(created.Value);
        }

        return Ok(result.Value);
    }

    /// <summary>
    /// Gets wallet details by UserId (Admin or Service lookup)
    /// </summary>
    [HttpGet("{userId:guid}")]
    public async Task<IActionResult> GetWalletByUserId(Guid userId, CancellationToken ct)
    {
        var query = new GetWalletByUserIdQuery(userId);
        var result = await _sender.Send(query, ct);

        if (result.IsFailure)
            return NotFound(new { error = result.Error });

        return Ok(result.Value);
    }

    /// <summary>
    /// Explicitly creates a wallet for a user
    /// </summary>
    [HttpPost]
    public async Task<IActionResult> CreateWallet([FromBody] CreateWalletRequest request, CancellationToken ct)
    {
        var targetUserId = request.UserId ?? CurrentUserId;
        var command = new CreateWalletCommand(targetUserId, request.Currency ?? "VND");
        var result = await _sender.Send(command, ct);

        if (result.IsFailure)
            return BadRequest(new { error = result.Error });

        return CreatedAtAction(nameof(GetWalletByUserId), new { userId = result.Value!.UserId }, result.Value);
    }

    /// <summary>
    /// Credits money to authenticated user's wallet via Banking Stored Procedure
    /// </summary>
    [HttpPost("credit")]
    public async Task<IActionResult> CreditWallet([FromBody] CreditWalletRequest request, CancellationToken ct)
    {
        var command = new CreditWalletCommand(
            CurrentUserId,
            request.Amount,
            request.Description ?? "Wallet topup",
            request.ReferenceId
        );

        var result = await _sender.Send(command, ct);

        if (result.IsFailure)
            return BadRequest(new { error = result.Error });

        return Ok(result.Value);
    }

    /// <summary>
    /// Debits money from authenticated user's wallet via Banking Stored Procedure
    /// </summary>
    [HttpPost("debit")]
    public async Task<IActionResult> DebitWallet([FromBody] DebitWalletRequest request, CancellationToken ct)
    {
        var command = new DebitWalletCommand(
            CurrentUserId,
            request.Amount,
            request.Description ?? "Payment transaction",
            request.ReferenceId
        );

        var result = await _sender.Send(command, ct);

        if (result.IsFailure)
            return BadRequest(new { error = result.Error });

        return Ok(result.Value);
    }

    /// <summary>
    /// Transfers money atomically to another user's wallet via sp_TransferWallet with deadlock prevention
    /// </summary>
    [HttpPost("transfer")]
    public async Task<IActionResult> TransferWallet([FromBody] TransferWalletRequest request, CancellationToken ct)
    {
        var command = new TransferWalletCommand(
            CurrentUserId,
            request.ReceiverUserId,
            request.Amount,
            request.Description ?? "P2P Wallet Transfer",
            request.ReferenceId
        );

        var result = await _sender.Send(command, ct);

        if (result.IsFailure)
            return BadRequest(new { error = result.Error });

        return Ok(result.Value);
    }

    /// <summary>
    /// Retrieves transaction audit ledger for authenticated user
    /// </summary>
    [HttpGet("transactions")]
    public async Task<IActionResult> GetMyTransactions([FromQuery] int limit = 50, CancellationToken ct = default)
    {
        var query = new GetTransactionsQuery(CurrentUserId, limit);
        var result = await _sender.Send(query, ct);

        if (result.IsFailure)
            return Ok(Array.Empty<WalletTransactionDto>());

        return Ok(result.Value);
    }

    /// <summary>
    /// Admin: Lists all wallets for risk monitoring and status control
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpGet("admin/all")]
    public async Task<IActionResult> AdminGetAllWallets(CancellationToken ct)
    {
        var wallets = await _dbContext.Wallets
            .AsNoTracking()
            .OrderByDescending(w => w.CreatedAtUtc)
            .Select(w => new WalletDto(w.Id, w.UserId, w.Balance, w.Currency, w.Status, w.CreatedAtUtc, w.UpdatedAtUtc))
            .ToListAsync(ct);

        return Ok(wallets);
    }

    /// <summary>
    /// Admin: Lock, suspend, close, or reactivate a user's wallet
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPut("admin/{walletId:guid}/status")]
    public async Task<IActionResult> AdminUpdateWalletStatus(
        Guid walletId,
        [FromBody] UpdateWalletStatusRequest request,
        CancellationToken ct)
    {
        var wallet = await _dbContext.Wallets.FirstOrDefaultAsync(w => w.Id == walletId, ct);
        if (wallet == null)
            return NotFound(new { error = "Wallet not found." });

        try
        {
            wallet.SetStatus(request.Status);
            await _dbContext.SaveChangesAsync(ct);
            return Ok(new WalletDto(wallet.Id, wallet.UserId, wallet.Balance, wallet.Currency, wallet.Status, wallet.CreatedAtUtc, wallet.UpdatedAtUtc));
        }
        catch (Exception ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    // =========================================================================
    // WITHDRAWAL / PAYOUT REQUESTS (Customer/Merchant + Admin Approval)
    // =========================================================================

    [HttpPost("withdrawals")]
    public async Task<IActionResult> CreateWithdrawalRequest([FromBody] CreateWithdrawalDto request, CancellationToken ct)
    {
        if (request.Amount < 10000)
            return BadRequest(new { error = "Minimum withdrawal amount is 10,000 VND." });

        if (string.IsNullOrWhiteSpace(request.BankName) ||
            string.IsNullOrWhiteSpace(request.AccountNumber) ||
            string.IsNullOrWhiteSpace(request.AccountHolder))
        {
            return BadRequest(new { error = "Bank name, account number, and account holder are required." });
        }

        var walletRes = await _sender.Send(new GetWalletByUserIdQuery(CurrentUserId), ct);
        if (walletRes.IsFailure || walletRes.Value == null)
            return NotFound(new { error = "Wallet not found." });

        var referenceCode = $"WD-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        var debitResult = await _sender.Send(new DebitWalletCommand(
            CurrentUserId,
            request.Amount,
            $"Withdrawal hold to {request.BankName} ({request.AccountNumber})",
            referenceCode
        ), ct);

        if (debitResult.IsFailure)
            return BadRequest(new { error = debitResult.Error });

        var withdrawal = WithdrawalRequest.Create(
            userId: CurrentUserId,
            walletId: walletRes.Value.Id,
            amount: request.Amount,
            bankName: request.BankName,
            accountNumber: request.AccountNumber,
            accountHolder: request.AccountHolder
        );

        await _dbContext.WithdrawalRequests.AddAsync(withdrawal, ct);
        await _dbContext.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetMyWithdrawals), null, withdrawal);
    }

    [HttpGet("withdrawals/my")]
    public async Task<IActionResult> GetMyWithdrawals(CancellationToken ct)
    {
        var items = await _dbContext.WithdrawalRequests
            .AsNoTracking()
            .Where(w => w.UserId == CurrentUserId)
            .OrderByDescending(w => w.CreatedAtUtc)
            .Take(50)
            .ToListAsync(ct);

        return Ok(items);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin/withdrawals")]
    public async Task<IActionResult> AdminGetWithdrawals(CancellationToken ct)
    {
        var items = await _dbContext.WithdrawalRequests
            .AsNoTracking()
            .OrderByDescending(w => w.CreatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        return Ok(items);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("admin/withdrawals/{withdrawalId:guid}")]
    public async Task<IActionResult> AdminResolveWithdrawal(
        Guid withdrawalId,
        [FromBody] ResolveWithdrawalDto request,
        CancellationToken ct)
    {
        var withdrawal = await _dbContext.WithdrawalRequests.FirstOrDefaultAsync(w => w.Id == withdrawalId, ct);
        if (withdrawal == null)
            return NotFound(new { error = "Withdrawal request not found." });

        if (!withdrawal.TryResolve(request.Approve, request.Note, out var error))
            return BadRequest(new { error });

        if (!request.Approve)
        {
            var creditRes = await _sender.Send(new CreditWalletCommand(
                withdrawal.UserId,
                withdrawal.Amount,
                $"Withdrawal rejected refund ({withdrawal.BankName} - {withdrawal.AccountNumber})",
                withdrawal.Id.ToString()
            ), ct);

            if (creditRes.IsFailure || creditRes.Value == null)
                return BadRequest(new { error = creditRes.Error ?? "Failed to refund rejected withdrawal." });

            await _publishEndpoint.Publish(new WalletCreditedIntegrationEvent(
                EventId: Guid.NewGuid(),
                OccurredOnUtc: DateTime.UtcNow,
                UserId: withdrawal.UserId,
                WalletId: withdrawal.WalletId,
                Amount: withdrawal.Amount,
                BalanceBefore: creditRes.Value.BalanceBefore,
                BalanceAfter: creditRes.Value.BalanceAfter,
                ReferenceId: withdrawal.Id.ToString(),
                Description: creditRes.Value.Description
            ), ct);
        }

        await _dbContext.SaveChangesAsync(ct);
        return Ok(withdrawal);
    }
}

public record CreateWalletRequest(Guid? UserId, string? Currency);
public record CreditWalletRequest(decimal Amount, string? Description, string? ReferenceId);
public record DebitWalletRequest(decimal Amount, string? Description, string? ReferenceId);
public record TransferWalletRequest(Guid ReceiverUserId, decimal Amount, string? Description, string? ReferenceId);
public record UpdateWalletStatusRequest(string Status);
public record CreateWithdrawalDto(decimal Amount, string BankName, string AccountNumber, string AccountHolder);
public record ResolveWithdrawalDto(bool Approve, string? Note = null);
