namespace Wallet.Domain.Entities;

public class WithdrawalRequest
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid WalletId { get; private set; }
    public decimal Amount { get; private set; }
    public string BankName { get; private set; } = null!;
    public string AccountNumber { get; private set; } = null!;
    public string AccountHolder { get; private set; } = null!;
    public string Status { get; private set; } = "Pending"; // Pending, Approved, Rejected
    public string? AdminNote { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? ProcessedAtUtc { get; private set; }

    private WithdrawalRequest() { }

    public static WithdrawalRequest Create(
        Guid userId,
        Guid walletId,
        decimal amount,
        string bankName,
        string accountNumber,
        string accountHolder)
    {
        return new WithdrawalRequest
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            WalletId = walletId,
            Amount = amount,
            BankName = bankName.Trim(),
            AccountNumber = accountNumber.Trim(),
            AccountHolder = accountHolder.Trim(),
            Status = "Pending",
            CreatedAtUtc = DateTime.UtcNow
        };
    }

    public bool TryResolve(bool approve, string? note, out string? error)
    {
        if (Status != "Pending")
        {
            error = $"Withdrawal request is already {Status}.";
            return false;
        }

        Status = approve ? "Approved" : "Rejected";
        AdminNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        ProcessedAtUtc = DateTime.UtcNow;
        error = null;
        return true;
    }
}
