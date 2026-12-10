import assert from "node:assert/strict";
import { buildStoreSettingsContracts, mergeStoreSettingsForUpdate } from "../services/storeSettings.js";
import { resolveDuitkuConfig } from "../services/duitku/duitkuConfig.service.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { buildIpaymuRequestHeaders, buildIpaymuRequestSignature, formatIpaymuTimestamp, hmacSha256LowerHex, sha256LowerHex, verifyIpaymuCallbackSignature, } from "../services/ipaymu/ipaymuSigner.service.js";
import { parseAndVerifyIpaymuCallback } from "../services/ipaymu/ipaymuCallbackParser.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { normalizeDynamicIpaymuChannels } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
async function run() {
    console.log("=== [1] Testing StoreSettings secret redaction (Fase 0 security fix) ===");
    const saved = mergeStoreSettingsForUpdate({}, {
        payments: {
            gatewayRoutingMode: "SINGLE_PRIMARY",
            primaryGateway: "DUITKU",
            duitkuEnabled: true,
            duitkuEnvironment: "sandbox",
            duitkuSandboxMerchantCode: "DS37518",
            duitkuSandboxApiKey: "cf7supersecretapikey0d",
            ipaymuEnabled: true,
            ipaymuEnvironment: "sandbox",
            ipaymuCheckoutMode: "channel_select",
            ipaymuSandboxVa: "0000001234567890",
            ipaymuSandboxApiKey: "SANDBOX-IPAYMU-SECRET-KEY-999",
            stripeEnabled: true,
            stripeKey: "pk_test_123456",
            stripeSecret: "sk_test_supersecret",
            stripeWebhookSecret: "whsec_supersecret",
        },
    });
    const contractDuitkuPrimary = buildStoreSettingsContracts(saved);
    // Assert NO secret leaked anywhere in admin response!
    const adminJson = JSON.stringify(contractDuitkuPrimary.admin.storeSettings);
    assert.ok(!adminJson.includes("cf7supersecretapikey0d"), "Duitku sandbox API key leaked!");
    assert.ok(!adminJson.includes("SANDBOX-IPAYMU-SECRET-KEY-999"), "iPaymu sandbox API key leaked!");
    assert.ok(!adminJson.includes("sk_test_supersecret"), "Stripe secret leaked!");
    assert.ok(!adminJson.includes("whsec_supersecret"), "Stripe webhook secret leaked!");
    assert.equal(contractDuitkuPrimary.admin.storeSettings.paymentMethods.duitku.sandboxApiKey, "");
    assert.equal(contractDuitkuPrimary.admin.storeSettings.paymentMethods.duitku.apiKey, "");
    assert.equal(contractDuitkuPrimary.admin.storeSettings.paymentMethods.ipaymu.sandboxApiKey, "");
    assert.equal(contractDuitkuPrimary.admin.storeSettings.paymentMethods.ipaymu.apiKey, "");
    assert.equal(contractDuitkuPrimary.admin.diagnostics.payments.duitku.sandboxApiKeyConfigured, true);
    assert.equal(contractDuitkuPrimary.admin.diagnostics.payments.ipaymu.sandboxApiKeyConfigured, true);
    console.log("PASS: Zero secrets leaked across payments.*, paymentMethods.*, and root.");
    console.log("=== [2] Testing Anti-Conflict Gateway Routing Policy ===");
    // Mode SINGLE_PRIMARY + primary DUITKU
    assert.equal(contractDuitkuPrimary.public.storeSettings.payments.duitkuEnabled, true);
    assert.equal(contractDuitkuPrimary.public.storeSettings.payments.ipaymuEnabled, false);
    assert.equal(contractDuitkuPrimary.admin.diagnostics.payments.ipaymu.standby, true);
    assert.equal(contractDuitkuPrimary.admin.diagnostics.payments.ipaymu.webhookReady, true);
    const ipaymuCfgWhenStandby = resolveIpaymuConfig({}, saved);
    assert.equal(ipaymuCfgWhenStandby.enabled, false, "iPaymu checkout must be blocked in SINGLE_PRIMARY when DUITKU is primary");
    assert.equal(ipaymuCfgWhenStandby.webhookEnabled, true, "iPaymu webhook must stay active for in-flight orders");
    // Switch primary to IPAYMU (SINGLE_PRIMARY)
    const ipaymuPrimary = mergeStoreSettingsForUpdate(saved, {
        payments: { primaryGateway: "IPAYMU" },
    });
    const contractIpaymuPrimary = buildStoreSettingsContracts(ipaymuPrimary);
    assert.equal(contractIpaymuPrimary.public.storeSettings.payments.duitkuEnabled, false);
    assert.equal(contractIpaymuPrimary.public.storeSettings.payments.ipaymuEnabled, true);
    assert.equal(contractIpaymuPrimary.admin.diagnostics.payments.duitku.standby, true);
    assert.equal(contractIpaymuPrimary.admin.diagnostics.payments.duitku.webhookReady, true);
    const duitkuCfgWhenStandby = resolveDuitkuConfig({ PUBLIC_BASE_URL: "https://tppreneurs.com" }, ipaymuPrimary);
    assert.equal(duitkuCfgWhenStandby.enabled, false, "Duitku checkout must be blocked in SINGLE_PRIMARY when IPAYMU is primary");
    assert.equal(duitkuCfgWhenStandby.webhookEnabled, true, "Duitku webhook must stay active for in-flight orders");
    // Mode MULTI_GATEWAY_CHOICE + primary IPAYMU
    const multiMode = mergeStoreSettingsForUpdate(ipaymuPrimary, {
        payments: { gatewayRoutingMode: "MULTI_GATEWAY_CHOICE" },
    });
    const contractMulti = buildStoreSettingsContracts(multiMode);
    assert.equal(contractMulti.public.storeSettings.payments.duitkuEnabled, true);
    assert.equal(contractMulti.public.storeSettings.payments.ipaymuEnabled, true);
    const methodCodes = contractMulti.public.storeSettings.payments.methods.map((m) => m.code);
    assert.equal(methodCodes[0], "IPAYMU", "Primary gateway IPAYMU should be ordered first");
    assert.equal(methodCodes[1], "DUITKU", "Secondary gateway DUITKU should appear second");
    console.log("PASS: SINGLE_PRIMARY & MULTI_GATEWAY_CHOICE anti-conflict routing verified.");
    console.log("=== [3] Testing iPaymu API v2 Signer & Headers ===");
    assert.equal(sha256LowerHex("{}"), "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a");
    const ts = formatIpaymuTimestamp(new Date(2026, 0, 2, 15, 30, 45));
    assert.equal(ts, "20260102153045");
    const getSig = buildIpaymuRequestSignature({
        method: "GET",
        va: "1179000899",
        apiKey: "TEST_API_KEY",
    });
    const expectedGetSig = hmacSha256LowerHex("GET:1179000899:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a:TEST_API_KEY", "TEST_API_KEY");
    assert.equal(getSig, expectedGetSig);
    const headers = buildIpaymuRequestHeaders({
        method: "POST",
        va: "1179000899",
        apiKey: "TEST_API_KEY",
        body: { referenceId: "ORD-1" },
    });
    assert.equal(headers.va, "1179000899");
    assert.equal(headers.timestamp.length, 14);
    assert.equal(headers.signature.length, 64);
    console.log("PASS: iPaymu API v2 SHA256 + HMAC-SHA256 signer matches spec.");
    console.log("=== [4] Testing iPaymu Callback Parser (Form & JSON) & Signature ===");
    const jsonPayload = JSON.stringify({
        trx_id: "12345678",
        sid: "SESSION-ABC",
        reference_id: "TP-261210-001",
        status: "berhasil",
        status_code: "1",
        via: "va",
        channel: "bca",
        total: "28000",
        merchant: "0000001234567890",
    });
    const validHeaderSig = hmacSha256LowerHex(jsonPayload, "0000001234567890");
    const parsedJson = parseAndVerifyIpaymuCallback({
        rawBody: Buffer.from(jsonPayload, "utf8"),
        contentType: "application/json",
        headerSignature: validHeaderSig,
        va: "0000001234567890",
        apiKey: "SANDBOX-IPAYMU-SECRET-KEY-999",
    });
    assert.equal(parsedJson.signatureValid, true);
    assert.equal(parsedJson.fields.reference_id, "TP-261210-001");
    assert.equal(parsedJson.fields.status_code, "1");
    const formPayload = "trx_id=998877&sid=SID-2&reference_id=TP-261210-002&status=expired&status_code=-2&via=qris&channel=qris&total=50000";
    const formSig = hmacSha256LowerHex(formPayload, "0000001234567890");
    const parsedForm = parseAndVerifyIpaymuCallback({
        rawBody: Buffer.from(formPayload, "utf8"),
        contentType: "application/x-www-form-urlencoded",
        headerSignature: formSig,
        va: "0000001234567890",
        apiKey: "SANDBOX-IPAYMU-SECRET-KEY-999",
    });
    assert.equal(parsedForm.signatureValid, true);
    assert.equal(parsedForm.fields.status_code, "-2");
    const badSigCheck = verifyIpaymuCallbackSignature({
        rawBody: Buffer.from(formPayload, "utf8"),
        headerSignature: "0".repeat(64),
        va: "0000001234567890",
        apiKey: "SANDBOX-IPAYMU-SECRET-KEY-999",
    });
    assert.equal(badSigCheck.valid, false);
    console.log("PASS: iPaymu callback parser & signature verifier work for JSON and form-urlencoded.");
    console.log("=== [5] Testing iPaymu Client & Channel Normalization ===");
    const normalizedChannels = normalizeDynamicIpaymuChannels([
        {
            Code: "va",
            Name: "Virtual Account",
            Channels: [
                { Code: "bca", Name: "BCA", Description: "BCA Virtual Account", FeatureStatus: "active", HealthStatus: "online", TransactionFee: { ActualFee: 4000, ActualFeeType: "FLAT" } },
                { Code: "bni", Name: "BNI", Description: "BNI Virtual Account", FeatureStatus: "active", HealthStatus: "maintenance" },
            ],
        },
        {
            Code: "qris",
            Name: "QRIS",
            Channels: [
                { Code: "qris", Name: "QRIS", Description: "QRIS", FeatureStatus: "active", HealthStatus: "online" },
            ],
        },
    ]);
    assert.equal(normalizedChannels.length, 2, "Maintenance channel should be filtered out");
    assert.equal(normalizedChannels[0].code, "va:bca");
    assert.equal(normalizedChannels[1].code, "qris:qris");
    const mockFetch = async (url) => {
        if (url.endsWith("/api/v2/payment")) {
            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify({
                    Status: 200,
                    Success: true,
                    Message: "Success",
                    Data: { SessionID: "SID-MOCK-001", Url: "https://sandbox-payment.ipaymu.com/SID-MOCK-001" },
                }),
            };
        }
        return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
                Status: 200,
                Success: true,
                Message: "Success",
                Data: { TransactionId: 12345678, ReferenceId: "TP-261210-001", Status: 1, Amount: 28000, PaidStatus: "berhasil" },
            }),
        };
    };
    const client = new IpaymuClient({
        config: resolveIpaymuConfig({ PUBLIC_BASE_URL: "https://tppreneurs.com" }, ipaymuPrimary),
        fetchImpl: mockFetch,
    });
    const created = await client.createRedirectPayment({
        referenceId: "TP-261210-001",
        amount: 28000,
        product: ["Buku Inovasi"],
        qty: ["1"],
        price: ["28000"],
        paymentMethod: "va",
        paymentChannel: "bca",
    });
    assert.equal(created.response.ok, true);
    assert.equal(created.response.sessionId, "SID-MOCK-001");
    assert.equal(created.response.paymentUrl, "https://sandbox-payment.ipaymu.com/SID-MOCK-001");
    const txCheck = await client.checkTransaction("12345678");
    assert.equal(txCheck.ok, true);
    assert.equal(txCheck.statusCode, 1);
    assert.equal(txCheck.amount, 28000);
    console.log("PASS: iPaymu client createRedirectPayment & checkTransaction verified.");
    console.log("\nALL IPAYMU & ANTI-CONFLICT SMOKE TESTS PASSED!");
}
run().catch((err) => {
    console.error("SMOKE TEST FAILED:", err);
    process.exit(1);
});
