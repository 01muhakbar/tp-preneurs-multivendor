/**
 * EMVCo QRIS Static-to-Dynamic Payload Generator (CRC16-CCITT / XMODEM 0x1021).
 * 100% self-hosted — zero external API dependency.
 */
/**
 * Standard EMVCo QRIS CRC16-CCITT (Polynomial 0x1021, Initial Value 0xFFFF, no reflection).
 */
export const computeCrc16Ccitt = (input) => {
    let crc = 0xffff;
    for (let i = 0; i < input.length; i += 1) {
        crc ^= (input.charCodeAt(i) & 0xff) << 8;
        for (let bit = 0; bit < 8; bit += 1) {
            if ((crc & 0x8000) !== 0) {
                crc = ((crc << 1) ^ 0x1021) & 0xffff;
            }
            else {
                crc = (crc << 1) & 0xffff;
            }
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
};
const parseTopLevelTlv = (raw) => {
    const payload = String(raw || "").trim();
    const tags = [];
    let cursor = 0;
    while (cursor < payload.length) {
        if (cursor + 4 > payload.length) {
            throw new Error("Invalid EMVCo QRIS payload: truncated TLV header.");
        }
        const tag = payload.slice(cursor, cursor + 2);
        const lenStr = payload.slice(cursor + 2, cursor + 4);
        if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) {
            throw new Error(`Invalid EMVCo QRIS TLV tag/length at offset ${cursor}.`);
        }
        const len = Number(lenStr);
        const valueStart = cursor + 4;
        const valueEnd = valueStart + len;
        if (valueEnd > payload.length) {
            throw new Error(`Invalid EMVCo QRIS TLV value exceeds length at tag ${tag}.`);
        }
        const value = payload.slice(valueStart, valueEnd);
        tags.push({ tag, value });
        cursor = valueEnd;
    }
    return tags;
};
const serializeTlv = (tag, value) => {
    const lengthStr = String(value.length).padStart(2, "0");
    return `${tag}${lengthStr}${value}`;
};
export const validateEmvcoQrisPayload = (rawPayload) => {
    const payload = String(rawPayload || "").trim();
    if (!payload || payload.length < 30) {
        return { valid: false, reason: "Payload QRIS terlalu pendek atau kosong." };
    }
    if (!payload.startsWith("000201")) {
        return { valid: false, reason: "Payload QRIS harus diawali dengan standar EMVCo '000201'." };
    }
    try {
        const tags = parseTopLevelTlv(payload);
        const tagMap = new Map(tags.map((entry) => [entry.tag, entry.value]));
        if (!tagMap.has("52") || !tagMap.has("53") || !tagMap.has("58") || !tagMap.has("59")) {
            return { valid: false, reason: "Payload QRIS tidak lengkap (tag wajib 52/53/58/59 tidak ditemukan)." };
        }
        if (tagMap.has("63")) {
            const crcIndex = payload.lastIndexOf("6304");
            if (crcIndex >= 0 && crcIndex + 8 === payload.length) {
                const bodyWithoutCrc = payload.slice(0, crcIndex + 4);
                const expectedCrc = computeCrc16Ccitt(bodyWithoutCrc);
                const actualCrc = payload.slice(crcIndex + 4).toUpperCase();
                if (expectedCrc !== actualCrc) {
                    return {
                        valid: false,
                        reason: `Checksum CRC16 QRIS tidak cocok (terbaca ${actualCrc}, seharusnya ${expectedCrc}).`,
                    };
                }
            }
        }
        return {
            valid: true,
            merchantName: tagMap.get("59") || undefined,
            merchantCity: tagMap.get("60") || undefined,
        };
    }
    catch (error) {
        return { valid: false, reason: error?.message || "Format TLV EMVCo QRIS tidak valid." };
    }
};
/**
 * Converts a Static EMVCo QRIS string into a Dynamic EMVCo QRIS string with locked IDR amount:
 *   1) Changes Tag 01 ("11" static -> "12" dynamic)
 *   2) Removes existing Tag 54 (amount) and Tag 63 (CRC)
 *   3) Injects Tag 54 with exact integer amount right after Tag 53 (Currency)
 *   4) Appends Tag 63 ("6304") + recalculated CRC16-CCITT checksum
 */
export const generateDynamicQrisPayload = (staticPayload, amountIdr) => {
    const normalizedAmount = Math.round(Number(amountIdr));
    if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount <= 0) {
        throw new Error("Nominal QRIS Dinamis harus berupa bilangan bulat positif.");
    }
    const check = validateEmvcoQrisPayload(staticPayload);
    if (!check.valid) {
        throw new Error(check.reason || "Payload QRIS statis tidak valid.");
    }
    const tags = parseTopLevelTlv(staticPayload.trim());
    const nextTags = [];
    let insertedAmount = false;
    const amountValue = String(normalizedAmount);
    for (const entry of tags) {
        // Strip old CRC (63) and old Amount (54)
        if (entry.tag === "63" || entry.tag === "54") {
            continue;
        }
        if (entry.tag === "01") {
            // 11 = static, 12 = dynamic
            nextTags.push({ tag: "01", value: "12" });
            continue;
        }
        nextTags.push(entry);
        if (entry.tag === "53") {
            nextTags.push({ tag: "54", value: amountValue });
            insertedAmount = true;
        }
    }
    if (!insertedAmount) {
        nextTags.push({ tag: "54", value: amountValue });
    }
    const bodyWithoutCrc = nextTags.map((entry) => serializeTlv(entry.tag, entry.value)).join("") + "6304";
    const crc = computeCrc16Ccitt(bodyWithoutCrc);
    return `${bodyWithoutCrc}${crc}`;
};
