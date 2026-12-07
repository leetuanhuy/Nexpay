using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Payment.API.Services;

namespace Nexpay.UnitTests;

public class WebhookSecurityServiceTests
{
    private static WebhookSecurityService CreateService(string key = "test_webhook_secret_key_2026")
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["PaymentSettings:WebhookChecksumKey"] = key
            })
            .Build();
        return new WebhookSecurityService(config);
    }

    [Fact]
    public void ComputeSignature_ShouldBeDeterministicRegardlessOfKeyOrder_AndIgnoreSignatureKey()
    {
        var service = CreateService();

        var payloadA = new Dictionary<string, object?>
        {
            ["orderCode"] = "TOPUP-100",
            ["amount"] = 250000,
            ["status"] = "Paid",
            ["signature"] = "should_be_ignored"
        };

        var payloadB = new Dictionary<string, object?>
        {
            ["status"] = "Paid",
            ["amount"] = 250000,
            ["orderCode"] = "TOPUP-100"
        };

        var sigA = service.ComputeSignature(payloadA);
        var sigB = service.ComputeSignature(payloadB);

        Assert.Equal(sigA, sigB);
        Assert.Equal(64, sigA.Length); // SHA256 hex length
    }

    [Fact]
    public void VerifySignature_ShouldSucceedForValidPayload_AndSupportJsonElements()
    {
        var service = CreateService();
        var json = """{"orderCode":"TOPUP-200","amount":500000,"paid":true}""";
        var doc = JsonDocument.Parse(json);
        var payload = doc.RootElement.EnumerateObject()
            .ToDictionary(p => p.Name, p => (object?)p.Value);

        var sig = service.ComputeSignature(payload);

        Assert.True(service.VerifySignature(payload, sig.ToUpperInvariant()));
    }

    [Fact]
    public void VerifySignature_ShouldFailWhenPayloadTamperedOrSignatureMissing()
    {
        var service = CreateService();
        var payload = new Dictionary<string, object?>
        {
            ["orderCode"] = "TOPUP-300",
            ["amount"] = 100000
        };
        var sig = service.ComputeSignature(payload);

        Assert.False(service.VerifySignature(payload, ""));

        payload["amount"] = 999999;
        Assert.False(service.VerifySignature(payload, sig));
    }
}
