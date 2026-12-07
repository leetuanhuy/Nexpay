using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace Payment.API.Services;

public interface IVnPayService
{
    bool IsConfigured { get; }
    string CreatePaymentUrl(string orderCode, decimal amount, string orderInfo, string ipAddress, string? returnUrl = null);
    bool VerifySignature(IQueryCollection query, out string? error);
}

public class VnPayService : IVnPayService
{
    private readonly string _tmnCode;
    private readonly string _hashSecret;
    private readonly string _paymentUrl;
    private readonly string _defaultReturnUrl;

    public VnPayService(IConfiguration configuration)
    {
        _tmnCode = configuration["VnPay:TmnCode"]?.Trim() ?? "";
        _hashSecret = configuration["VnPay:HashSecret"]?.Trim() ?? "";
        _paymentUrl = configuration["VnPay:PaymentUrl"]?.Trim()
            ?? "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html";
        _defaultReturnUrl = configuration["VnPay:ReturnUrl"]?.Trim()
            ?? "http://localhost:3000/vnpay-return";
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_tmnCode) &&
        !string.IsNullOrWhiteSpace(_hashSecret) &&
        !_hashSecret.StartsWith("PASTE_YOUR_", StringComparison.OrdinalIgnoreCase);

    public string CreatePaymentUrl(string orderCode, decimal amount, string orderInfo, string ipAddress, string? returnUrl = null)
    {
        if (!IsConfigured)
        {
            throw new InvalidOperationException("VNPAY Sandbox is not configured. Set VNPAY_TMN_CODE and VNPAY_HASH_SECRET in .env.");
        }

        // VNPAY requires GMT+7 timestamps
        var vnNow = DateTime.UtcNow.AddHours(7);
        var expire = vnNow.AddMinutes(15);
        var cleanIp = string.IsNullOrWhiteSpace(ipAddress) || ipAddress == "::1" ? "127.0.0.1" : ipAddress;

        var vnpParams = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_Version"] = "2.1.0",
            ["vnp_Command"] = "pay",
            ["vnp_TmnCode"] = _tmnCode,
            ["vnp_Amount"] = ((long)(amount * 100)).ToString(),
            ["vnp_CreateDate"] = vnNow.ToString("yyyyMMddHHmmss"),
            ["vnp_CurrCode"] = "VND",
            ["vnp_IpAddr"] = cleanIp,
            ["vnp_Locale"] = "vn",
            ["vnp_OrderInfo"] = orderInfo,
            ["vnp_OrderType"] = "other",
            ["vnp_ReturnUrl"] = string.IsNullOrWhiteSpace(returnUrl) ? _defaultReturnUrl : returnUrl,
            ["vnp_TxnRef"] = orderCode,
            ["vnp_ExpireDate"] = expire.ToString("yyyyMMddHHmmss")
        };

        var queryString = BuildSignedQueryString(vnpParams);
        var secureHash = ComputeHmacSha512(_hashSecret, queryString);

        return $"{_paymentUrl}?{queryString}&vnp_SecureHash={secureHash}";
    }

    public bool VerifySignature(IQueryCollection query, out string? error)
    {
        error = null;
        if (!IsConfigured)
        {
            error = "VNPAY Sandbox secret is not configured.";
            return false;
        }

        var providedHash = query["vnp_SecureHash"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(providedHash))
        {
            error = "Missing vnp_SecureHash parameter.";
            return false;
        }

        var vnpParams = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var (key, value) in query)
        {
            if (string.IsNullOrEmpty(key) ||
                !key.StartsWith("vnp_", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(key, "vnp_SecureHash", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(key, "vnp_SecureHashType", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var val = value.FirstOrDefault();
            if (!string.IsNullOrEmpty(val))
            {
                vnpParams[key] = val;
            }
        }

        var rawData = BuildSignedQueryString(vnpParams);
        var computedHash = ComputeHmacSha512(_hashSecret, rawData);

        var computedBytes = Encoding.UTF8.GetBytes(computedHash);
        var providedBytes = Encoding.UTF8.GetBytes(providedHash.Trim().ToLowerInvariant());

        if (computedBytes.Length != providedBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(computedBytes, providedBytes))
        {
            error = "Invalid VNPAY HMAC-SHA512 signature.";
            return false;
        }

        return true;
    }

    private static string BuildSignedQueryString(SortedDictionary<string, string> sortedParams)
    {
        var sb = new StringBuilder();
        foreach (var kvp in sortedParams)
        {
            if (string.IsNullOrEmpty(kvp.Value)) continue;
            if (sb.Length > 0) sb.Append('&');
            sb.Append(WebUtility.UrlEncode(kvp.Key));
            sb.Append('=');
            sb.Append(WebUtility.UrlEncode(kvp.Value));
        }
        return sb.ToString();
    }

    private static string ComputeHmacSha512(string key, string data)
    {
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(key));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
