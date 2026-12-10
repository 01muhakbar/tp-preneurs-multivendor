/**
 * Ready-to-paste integration templates for TP Preneurs Self-Hosted Direct Pay Bridge.
 * Zero third-party SaaS dependency: runs either on Google Apps Script (free 24/7)
 * or directly on the Merchant's Android device via MacroDroid / Tasker.
 */

export function buildGoogleAppsScriptTemplate({ webhookUrl, heartbeatUrl, apiKey, webhookSecret }) {
  const safeUrl = String(webhookUrl || "https://tppreneurs.com/api/payments/direct/bridge/webhook").trim();
  const safeHeartbeat = String(
    heartbeatUrl || "https://tppreneurs.com/api/payments/direct/bridge/heartbeat"
  ).trim();
  const safeKey = String(apiKey || "TEMPEL_BRIDGE_API_KEY_ANDA_DI_SINI").trim();
  const safeSecret = String(webhookSecret || "TEMPEL_BRIDGE_HMAC_SECRET_ANDA_DI_SINI").trim();

  return `/**
 * TP Preneurs — Self-Hosted Direct Pay Bridge (Google Apps Script 24/7)
 * Gratis, berjalan di server Google 24 jam tanpa HP harus terus menyala.
 *
 * Cara Pasang (2 Menit):
 * 1. Buka https://script.google.com -> klik "New Project"
 * 2. Hapus isi awal, lalu tempel seluruh kode ini & tekan Ctrl+S
 * 3. Jalankan fungsi "checkPaymentEmails" sekali untuk memberi izin Gmail
 * 4. Buka menu "Triggers" (ikon jam) -> Add Trigger:
 *    - Function: checkPaymentEmails
 *    - Event source: Time-driven -> Minutes timer -> Every minute
 */

const CONFIG = {
  WEBHOOK_URL: "${safeUrl}",
  HEARTBEAT_URL: "${safeHeartbeat}",
  BRIDGE_API_KEY: "${safeKey}",
  BRIDGE_SECRET: "${safeSecret}",
  DEVICE_ID: "gmail-apps-script-24x7",
  PROCESSED_LABEL: "TP-Bridge-Synced",
  // Kata kunci email notifikasi uang masuk (DANA Bisnis, GoPay, BCA, BRI, Mandiri, BSI, SeaBank)
  GMAIL_QUERY:
    'is:unread -label:TP-Bridge-Synced newer_than:1d ("QRIS" OR "DANA Bisnis" OR "GoBiz" OR "Transfer Masuk" OR "Dana Masuk" OR "Uang Masuk" OR "Pembayaran diterima" OR "BCA" OR "BRI" OR "Mandiri" OR "BSI" OR "SeaBank")',
};

function computeHmacSha256Hex(message, secret) {
  const sigBytes = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(message).getBytes(),
    Utilities.newBlob(secret).getBytes()
  );
  return sigBytes
    .map(function (b) {
      const hex = (b < 0 ? b + 256 : b).toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    })
    .join("");
}

function sendSignedPost(url, payloadObj) {
  const rawBody = JSON.stringify(payloadObj);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = computeHmacSha256Hex(timestamp + "." + rawBody, CONFIG.BRIDGE_SECRET);

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    muteHttpExceptions: true,
    headers: {
      "X-Bridge-Key": CONFIG.BRIDGE_API_KEY,
      "X-Bridge-Timestamp": timestamp,
      "X-Bridge-Signature": signature,
    },
    payload: rawBody,
  });

  return {
    code: response.getResponseCode(),
    body: response.getContentText(),
  };
}

function checkPaymentEmails() {
  // 1. Kirim heartbeat agar Dashboard Admin menampilkan status Bridge ONLINE
  try {
    sendSignedPost(CONFIG.HEARTBEAT_URL, {
      deviceId: CONFIG.DEVICE_ID,
      source: "gmail.appscript",
    });
  } catch (e) {
    Logger.log("Heartbeat warning: " + e);
  }

  // 2. Ambil atau buat label penanda agar email tidak diproses dua kali
  let label = GmailApp.getUserLabelByName(CONFIG.PROCESSED_LABEL);
  if (!label) {
    label = GmailApp.createLabel(CONFIG.PROCESSED_LABEL);
  }

  const threads = GmailApp.search(CONFIG.GMAIL_QUERY, 0, 15);
  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    const messages = thread.getMessages();
    let allOk = true;

    for (let j = 0; j < messages.length; j++) {
      const msg = messages[j];
      const subject = msg.getSubject() || "";
      const plainBody = (msg.getPlainBody() || "").replace(/\\s+/g, " ").slice(0, 1200);

      const res = sendSignedPost(CONFIG.WEBHOOK_URL, {
        deviceId: CONFIG.DEVICE_ID,
        appPackage: "gmail.appscript",
        channelHint: subject.slice(0, 50),
        title: subject.slice(0, 200),
        text: plainBody,
      });

      Logger.log("Email [" + subject + "] -> HTTP " + res.code + " " + res.body);
      if (res.code < 200 || res.code >= 300) {
        allOk = false;
      }
    }

    if (allOk) {
      thread.addLabel(label);
    }
  }
}
`;
}

export function buildMacroDroidJsonBody() {
  return JSON.stringify(
    {
      deviceId: "hp-merchant-android",
      appPackage: "[not_app_package]",
      title: "[not_title]",
      text: "[notification]",
    },
    null,
    2
  );
}

export function buildTaskerCurlSnippet({ webhookUrl, apiKey, webhookSecret }) {
  const safeUrl = String(webhookUrl || "https://tppreneurs.com/api/payments/direct/bridge/webhook").trim();
  const safeKey = String(apiKey || "TEMPEL_BRIDGE_API_KEY").trim();
  const safeSecret = String(webhookSecret || "TEMPEL_BRIDGE_HMAC_SECRET").trim();

  return `# Rumus Signature HMAC-SHA256:
# timestamp = Unix Epoch detik (contoh: 1733800000)
# signature = HMAC_SHA256_HEX(timestamp + "." + rawBody, "${safeSecret}")

curl -X POST "${safeUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-Bridge-Key: ${safeKey}" \\
  -H "X-Bridge-Timestamp: <UNIX_SECONDS>" \\
  -H "X-Bridge-Signature: <HMAC_SHA256_HEX>" \\
  -d '{"deviceId":"android-bridge-1","appPackage":"id.dana","title":"DANA Bisnis","text":"Pembayaran QRIS diterima sebesar Rp 28.147"}'`;
}
