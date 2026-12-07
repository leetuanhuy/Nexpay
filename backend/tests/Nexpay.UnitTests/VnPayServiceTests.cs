using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Primitives;
using Payment.API.Services;

namespace Nexpay.UnitTests;

public class VnPayServiceTests
{
    private static IConfiguration BuildConfig(string tmnCode = "TESTCODE", string secret = "TESTSECRET1234567890")
    {
        return new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["VnPay:TmnCode"] = tmnCode,
                ["VnPay:HashSecret"] = secret,
                ["VnPay:PaymentUrl"] = "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html",
                ["VnPay:ReturnUrl"] = "http://localhost:3000/vnpay-return"
            })
            .Build();
    }

    [Fact]
    public void IsConfigured_ShouldBeFalseWhenPlaceholderOrMissing()
    {
        var unconfigured = new VnPayService(BuildConfig("CODE", "PASTE_YOUR_SECRET"));
        Assert.False(unconfigured.IsConfigured);

        var configured = new VnPayService(BuildConfig());
        Assert.True(configured.IsConfigured);
    }

    [Fact]
    public void CreatePaymentUrl_AndVerifySignature_ShouldRoundTripValidly()
    {
        var service = new VnPayService(BuildConfig());

        var url = service.CreatePaymentUrl("TOPUP-001", 100_000m, "Topup Nexpay", "127.0.0.1");
        var uri = new Uri(url);
        var parsed = QueryHelpers.ParseQuery(uri.Query);

        var query = new QueryCollection(parsed.ToDictionary(k => k.Key, v => v.Value));
        var valid = service.VerifySignature(query, out var error);

        Assert.True(valid);
        Assert.Null(error);
    }

    [Fact]
    public void VerifySignature_ShouldFailWhenAmountIsTampered()
    {
        var service = new VnPayService(BuildConfig());

        var url = service.CreatePaymentUrl("TOPUP-002", 100_000m, "Topup Nexpay", "127.0.0.1");
        var uri = new Uri(url);
        var parsed = QueryHelpers.ParseQuery(uri.Query)
            .ToDictionary(k => k.Key, v => v.Value);

        parsed["vnp_Amount"] = new StringValues("99999900");
        var tamperedQuery = new QueryCollection(parsed);

        var valid = service.VerifySignature(tamperedQuery, out var error);

        Assert.False(valid);
        Assert.NotNull(error);
    }
}
