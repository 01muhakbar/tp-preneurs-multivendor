import assert from "node:assert/strict";
import { computeCrc16Ccitt, generateDynamicQrisPayload, validateEmvcoQrisPayload, } from "../services/directPay/qrisDynamicGenerator.service.js";
import { buildDirectBridgeSignature, classifyIncomingPaymentNotification, parseIndonesianRupiahAmount, verifyDirectBridgeSignature, verifyDirectBridgeToken, } from "../services/directPay/directBridgeSigner.service.js";
import { buildStoreSettingsContracts, DEFAULT_STORE_SETTINGS, } from "../services/storeSettings.js";
import { resolveDirectPayConfig } from "../services/directPay/directPayConfig.service.js";
import { resolveDuitkuConfig } from "../services/duitku/duitkuConfig.service.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
const buildValidSampleStaticQris = () => {
    const merchantName = "TP PRENEURS OFFICIAL";
    const merchantCity = "MAKASSAR";
    const tag26Val = "0014ID.CO.QRIS.WWW";
    const body = "000201" +
        "010211" +
        `26${String(tag26Val.length).padStart(2, "0")}${tag26Val}` +
        "52045999" +
        "5303360" +
        "5802ID" +
        `59${String(merchantName.length).padStart(2, "0")}${merchantName}` +
        `60${String(merchantCity.length).padStart(2, "0")}${merchantCity}` +
        "6304";
    const crc = computeCrc16Ccitt(body);
    return `${body}${crc}`;
};
const run = () => {
    console.log("1. Testing EMVCo Static-to-Dynamic QRIS Converter & CRC16-CCITT...");
    const staticQris = buildValidSampleStaticQris();
    const staticValidation = validateEmvcoQrisPayload(staticQris);
    assert.equal(staticValidation.valid, true, `Sample static QRIS must be valid: ${staticValidation.reason}`);
    assert.equal(staticValidation.merchantName, "TP PRENEURS OFFICIAL");
    assert.equal(staticValidation.merchantCity, "MAKASSAR");
    const dynamicQris = generateDynamicQrisPayload(staticQris, 28147);
    assert.ok(dynamicQris.includes("010212"), "Dynamic QRIS must switch Point of Initiation Method to 010212");
    assert.ok(dynamicQris.includes("540528147"), "Dynamic QRIS must inject Tag 54 with exact payable amount 28147");
    const dynamicValidation = validateEmvcoQrisPayload(dynamicQris);
    assert.equal(dynamicValidation.valid, true, `Generated dynamic QRIS must pass CRC16 validation: ${dynamicValidation.reason}`);
    // Corrupt one byte -> must fail CRC16 check
    const tamperedQris = dynamicQris.slice(0, -1) + (dynamicQris.endsWith("0") ? "1" : "0");
    assert.equal(validateEmvcoQrisPayload(tamperedQris).valid, false, "Tampered QRIS must fail CRC16 validation");
    console.log("   OK: Static -> Dynamic QRIS + CRC16 verified.");
    console.log("2. Testing Indonesian Rupiah Notification Parser...");
    assert.equal(parseIndonesianRupiahAmount({ text: "Dana masuk Rp 28.147 dari BCA Mobile" }), 28147);
    assert.equal(parseIndonesianRupiahAmount({ text: "QRIS diterima Rp28.147,00 di Merchant" }), 28147);
    assert.equal(parseIndonesianRupiahAmount({ text: "Transfer masuk IDR 150,231 berhasil" }), 150231);
    assert.equal(parseIndonesianRupiahAmount({ text: "Pembayaran masuk sebesar 1.250.555" }), 1250555);
    assert.equal(parseIndonesianRupiahAmount({ text: "Promo diskon tanpa nominal" }), null);
    console.log("   OK: Indonesian Rupiah parser verified.");
    console.log("3. Testing Self-Hosted Bridge HMAC-SHA256 Signing & Verification...");
    const secret = "whsec_test_direct_pay_secret_2026";
    const rawBody = JSON.stringify({
        event: "payment.received",
        amount: 28147,
        sourceApp: "com.bca.mobile",
        rawText: "Dana masuk Rp 28.147",
    });
    const nowSec = Math.floor(Date.now() / 1000);
    const sig = buildDirectBridgeSignature({ rawBody, timestamp: String(nowSec), secret });
    const validCheck = verifyDirectBridgeSignature({
        rawBody,
        timestamp: String(nowSec),
        signature: sig,
        secret,
        nowMs: nowSec * 1000,
    });
    assert.equal(validCheck.valid, true, `Valid HMAC signature must pass: ${validCheck.reason}`);
    const tamperedCheck = verifyDirectBridgeSignature({
        rawBody: rawBody.replace("28147", "99999"),
        timestamp: String(nowSec),
        signature: sig,
        secret,
        nowMs: nowSec * 1000,
    });
    assert.equal(tamperedCheck.valid, false, "Tampered body must fail HMAC verification");
    const expiredCheck = verifyDirectBridgeSignature({
        rawBody,
        timestamp: String(nowSec - 600),
        signature: buildDirectBridgeSignature({ rawBody, timestamp: String(nowSec - 600), secret }),
        secret,
        nowMs: nowSec * 1000,
        maxSkewSeconds: 300,
    });
    assert.equal(expiredCheck.valid, false, "Expired timestamp (>5m skew) must fail replay protection");
    // Dual-Mode Simple Token check (MacroDroid mode)
    assert.equal(verifyDirectBridgeToken({ providedSecret: secret, secret }).valid, true, "Matching Bridge token must pass");
    assert.equal(verifyDirectBridgeToken({ providedSecret: "wrong_token", secret }).valid, false, "Wrong Bridge token must fail");
    assert.equal(verifyDirectBridgeToken({ providedSecret: "", secret }).valid, false, "Empty Bridge token must fail");
    console.log("   OK: Bridge HMAC-SHA256 & Dual-Mode Token auth verified.");
    console.log("3b. Testing Credit-Only & Anti-Debit/Promo Notification Classifier...");
    assert.equal(classifyIncomingPaymentNotification({
        title: "DANA Bisnis",
        text: "Pembayaran QRIS masuk sebesar Rp 28.147 berhasil diterima di Akbar Cahaya",
    }).decision, "CREDIT", "DANA Bisnis incoming QRIS must classify as CREDIT");
    assert.equal(classifyIncomingPaymentNotification({
        title: "BCA Mobile",
        text: "Dana masuk Rp 150.231 dari transfer antar bank",
    }).decision, "CREDIT", "BCA incoming transfer must classify as CREDIT");
    assert.equal(classifyIncomingPaymentNotification({
        title: "DANA",
        text: "Transfer berhasil ke Budi sebesar Rp 28.147",
    }).decision, "IGNORE_DEBIT", "Outgoing transfer must be ignored as IGNORE_DEBIT");
    assert.equal(classifyIncomingPaymentNotification({
        title: "BCA",
        text: "Anda telah membayar tagihan sebesar Rp 28.147",
    }).decision, "IGNORE_DEBIT", "Outgoing bill payment must be ignored as IGNORE_DEBIT");
    assert.equal(classifyIncomingPaymentNotification({
        title: "DANA Promo",
        text: "Promo cashback hingga Rp 28.147 pakai DANA hari ini!",
    }).decision, "IGNORE_NON_PAYMENT", "Promo/cashback notification must be ignored");
    assert.equal(classifyIncomingPaymentNotification({
        title: "BRI",
        text: "Kode OTP verifikasi Anda adalah 281470. Jangan berikan kode ini.",
    }).decision, "IGNORE_NON_PAYMENT", "OTP notification must be ignored");
    console.log("   OK: Credit-Only & Anti-Debit/Promo classifier verified.");
    console.log("4. Testing 3-Rail Anti-Conflict Routing Policy & Secret Redaction...");
    const baseChannels = [
        {
            id: "qris-main",
            type: "QRIS",
            code: "QRIS",
            label: "QRIS Resmi Platform",
            enabled: true,
            qrisStaticPayload: staticQris,
            merchantName: "TP PRENEURS OFFICIAL",
            accountName: "TP Preneurs",
        },
        {
            id: "bca-main",
            type: "BANK",
            code: "BCA",
            label: "Transfer Bank BCA",
            enabled: true,
            accountNumber: "1234567890",
            accountName: "PT TP PRENEURS",
        },
    ];
    // Mode A: SINGLE_PRIMARY with PLATFORM_DIRECT active -> Duitku & iPaymu must be standby/disabled for new checkout
    const singleDirectSettings = {
        ...DEFAULT_STORE_SETTINGS,
        payments: {
            ...DEFAULT_STORE_SETTINGS.payments,
            gatewayRoutingMode: "SINGLE_PRIMARY",
            primaryGateway: "PLATFORM_DIRECT",
            cashOnDeliveryEnabled: false,
            manualTransferEnabled: true,
            duitkuEnabled: true,
            duitkuEnvironment: "sandbox",
            duitkuSandboxMerchantCode: "DS12345",
            duitkuSandboxApiKey: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
            ipaymuEnabled: true,
            ipaymuEnvironment: "sandbox",
            ipaymuSandboxVa: "000000111222",
            ipaymuSandboxApiKey: "SANDBOX-1234-5678-90AB-CDEF12345678",
            platformDirect: {
                ...DEFAULT_STORE_SETTINGS.payments.platformDirect,
                enabled: true,
                bridgeEnabled: true,
                bridgeApiKey: "dpk_super_secret_key_99999",
                bridgeWebhookSecret: "dps_super_secret_wh_88888",
                channels: baseChannels,
            },
        },
    };
    const contractSingle = buildStoreSettingsContracts(singleDirectSettings);
    const directCfgSingle = resolveDirectPayConfig({}, singleDirectSettings);
    const duitkuCfgSingle = resolveDuitkuConfig({}, singleDirectSettings);
    const ipaymuCfgSingle = resolveIpaymuConfig({}, singleDirectSettings);
    assert.equal(directCfgSingle.enabled, true, "Direct Pay must be active when SINGLE_PRIMARY=PLATFORM_DIRECT");
    assert.equal(duitkuCfgSingle.enabled, false, "Duitku must be standby (disabled for new checkout) when SINGLE_PRIMARY=PLATFORM_DIRECT");
    assert.equal(ipaymuCfgSingle.enabled, false, "iPaymu must be standby (disabled for new checkout) when SINGLE_PRIMARY=PLATFORM_DIRECT");
    assert.equal(duitkuCfgSingle.webhookEnabled, true, "Duitku webhook must stay enabled for in-flight orders");
    assert.equal(ipaymuCfgSingle.webhookEnabled, true, "iPaymu webhook must stay enabled for in-flight orders");
    assert.equal(contractSingle.public.storeSettings.payments.platformDirectEnabled, true);
    assert.equal(contractSingle.public.storeSettings.payments.duitkuEnabled, false);
    assert.equal(contractSingle.public.storeSettings.payments.ipaymuEnabled, false);
    assert.equal(contractSingle.public.storeSettings.payments.manualTransferEnabled, false, "Legacy Manual Transfer must hide when Platform Direct Pay is active");
    assert.equal(contractSingle.public.storeSettings.payments.methods.map((m) => m.code).join(","), "PLATFORM_DIRECT", "Only PLATFORM_DIRECT should be listed in public methods under SINGLE_PRIMARY=PLATFORM_DIRECT");
    // Secret leakage audit: admin response must redact raw bridge secrets
    const adminDirect = contractSingle.admin.storeSettings.payments.platformDirect;
    const diagDirect = contractSingle.admin.diagnostics.payments.platformDirect;
    assert.equal(adminDirect.bridgeApiKey, "", "Admin response must blank raw bridgeApiKey");
    assert.equal(adminDirect.bridgeWebhookSecret, "", "Admin response must blank raw bridgeWebhookSecret");
    assert.equal(diagDirect.bridgeApiKeyConfigured, true);
    assert.equal(diagDirect.bridgeWebhookSecretConfigured, true);
    assert.ok(!JSON.stringify(contractSingle.public).includes("dpk_super_secret_key_99999"), "Public response must never leak bridgeApiKey");
    assert.ok(!JSON.stringify(contractSingle.public).includes("dps_super_secret_wh_88888"), "Public response must never leak bridgeWebhookSecret");
    assert.ok(!JSON.stringify(contractSingle.public).includes(staticQris), "Public response must never leak raw static QRIS payload");
    // Mode B: MULTI_GATEWAY_CHOICE -> All 3 rails active, ordered by primaryGateway first
    const multiSettings = {
        ...singleDirectSettings,
        payments: {
            ...singleDirectSettings.payments,
            gatewayRoutingMode: "MULTI_GATEWAY_CHOICE",
            primaryGateway: "PLATFORM_DIRECT",
        },
    };
    const contractMulti = buildStoreSettingsContracts(multiSettings);
    assert.equal(contractMulti.public.storeSettings.payments.platformDirectEnabled, true);
    assert.equal(contractMulti.public.storeSettings.payments.duitkuEnabled, true);
    assert.equal(contractMulti.public.storeSettings.payments.ipaymuEnabled, true);
    assert.deepEqual(contractMulti.public.storeSettings.payments.methods.map((m) => m.code), ["PLATFORM_DIRECT", "DUITKU", "IPAYMU"], "MULTI_GATEWAY_CHOICE with primary=PLATFORM_DIRECT should expose all 3 rails with PLATFORM_DIRECT first");
    console.log("   OK: 3-Rail Anti-Conflict Routing & Zero Secret Leakage verified.");
    console.log("\nALL PLATFORM DIRECT PAY SMOKE TESTS PASSED!");
};
run();
