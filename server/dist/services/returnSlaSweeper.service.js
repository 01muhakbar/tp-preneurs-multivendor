import { Op } from "sequelize";
import { Suborder } from "../models/Suborder.js";
import { Shipment } from "../models/Shipment.js";
import { TrackingEvent } from "../models/TrackingEvent.js";
/**
 * Sweep suborders with expired Return & Refund SLAs ala Shopee:
 * 1. SELLER_RESPONSE (RETURN_REQUESTED): Auto-Approve after 48h.
 *    - REFUND_ONLY -> REFUNDED
 *    - RETURN_AND_REFUND -> WAITING_RETURN_SHIPPING with 4-day buyer SLA
 * 2. BUYER_SHIPPING (WAITING_RETURN_SHIPPING): Auto-Cancel after 96h without tracking.
 *    - -> RETURN_REJECTED (release escrow to seller)
 * 3. BUYER_OFFER_REVIEW (SELLER_OFFERED_PARTIAL): Auto-escalate after 48h.
 *    - -> RETURN_DISPUTED (Admin Dispute Center)
 * 4. SELLER_INSPECTION (RETURN_IN_TRANSIT): Auto-refund after 72h without dispute.
 *    - -> REFUNDED
 */
export async function sweepReturnSlaTimeouts() {
    let sweptCount = 0;
    const now = new Date();
    try {
        const expiredSuborders = await Suborder.findAll({
            where: {
                returnStatus: {
                    [Op.in]: [
                        "RETURN_REQUESTED",
                        "WAITING_RETURN_SHIPPING",
                        "SELLER_OFFERED_PARTIAL",
                        "RETURN_IN_TRANSIT",
                    ],
                },
                returnSlaDeadline: {
                    [Op.ne]: null,
                    [Op.lte]: now,
                },
            },
        });
        for (const suborder of expiredSuborders) {
            try {
                const status = String(suborder.returnStatus || "").toUpperCase();
                const solutionType = String(suborder.returnSolutionType || "REFUND_ONLY").toUpperCase();
                const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
                if (status === "RETURN_REQUESTED") {
                    // Seller response SLA expired (2x24h) -> Auto Approve
                    if (solutionType === "RETURN_AND_REFUND") {
                        const buyerDeadline = new Date(Date.now() + 96 * 3600 * 1000);
                        await suborder.update({
                            returnStatus: "WAITING_RETURN_SHIPPING",
                            returnSlaStage: "BUYER_SHIPPING",
                            returnSlaDeadline: buyerDeadline,
                            returnSellerNotes: (suborder.returnSellerNotes ? suborder.returnSellerNotes + " | " : "") +
                                "[Sistem: Disetujui otomatis karena batas waktu respons penjual 2x24 jam habis]",
                        });
                        if (shipment) {
                            await TrackingEvent.create({
                                shipmentId: shipment.id,
                                eventType: "WAITING_RETURN_SHIPPING",
                                eventLabel: "Pengajuan Disetujui Otomatis (SLA Penjual Habis)",
                                eventDescription: "Penjual tidak merespon dalam batas waktu 2x24 jam. Sistem menyetujui pengembalian fisik. Pembeli memiliki waktu 4 hari untuk mengirimkan paket retur dan memasukkan nomor resi.",
                                source: "SYSTEM",
                                occurredAt: new Date(),
                            }).catch(() => { });
                        }
                    }
                    else {
                        // REFUND_ONLY -> Directly REFUNDED
                        const refundAmount = Number(suborder.returnRequestedAmount) > 0
                            ? Number(suborder.returnRequestedAmount)
                            : Number(suborder.totalAmount);
                        await suborder.update({
                            returnStatus: "REFUNDED",
                            returnApprovedRefundAmount: refundAmount,
                            returnRefundTransferredAt: new Date(),
                            returnSlaStage: null,
                            returnSlaDeadline: null,
                            returnSellerNotes: (suborder.returnSellerNotes ? suborder.returnSellerNotes + " | " : "") +
                                "[Sistem: Refund otomatis disetujui karena batas waktu respons penjual 2x24 jam habis]",
                        });
                        if (shipment) {
                            await TrackingEvent.create({
                                shipmentId: shipment.id,
                                eventType: "REFUNDED",
                                eventLabel: "Refund Otomatis Disetujui (SLA Penjual Habis)",
                                eventDescription: "Penjual tidak memberikan tanggapan dalam batas waktu 2x24 jam. Sistem secara otomatis menyetujui pengembalian dana penuh kepada pembeli.",
                                source: "SYSTEM",
                                occurredAt: new Date(),
                            }).catch(() => { });
                        }
                    }
                    sweptCount++;
                }
                else if (status === "WAITING_RETURN_SHIPPING") {
                    // Buyer did not submit return shipping tracking within SLA -> Auto Cancel
                    await suborder.update({
                        returnStatus: "RETURN_REJECTED",
                        returnSlaStage: null,
                        returnSlaDeadline: null,
                        returnAdminNotes: (suborder.returnAdminNotes ? suborder.returnAdminNotes + " | " : "") +
                            "[Sistem: Komplain retur dibatalkan otomatis karena pembeli tidak mengirimkan resi pengembalian dalam 4 hari kerja. Dana transaksi dilepaskan ke penjual.]",
                    });
                    if (shipment) {
                        await TrackingEvent.create({
                            shipmentId: shipment.id,
                            eventType: "RETURN_REJECTED",
                            eventLabel: "Komplain Dibatalkan Otomatis (SLA Pembeli Habis)",
                            eventDescription: "Pembeli melewati batas waktu pengiriman barang retur (4x24 jam) tanpa memasukkan resi valid. Pengajuan pengembalian ditutup dan dana diteruskan ke saldo penjual.",
                            source: "SYSTEM",
                            occurredAt: new Date(),
                        }).catch(() => { });
                    }
                    sweptCount++;
                }
                else if (status === "SELLER_OFFERED_PARTIAL") {
                    // Buyer did not respond to partial offer -> Auto Escalate to Admin Dispute
                    const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
                    await suborder.update({
                        returnStatus: "RETURN_DISPUTED",
                        returnSlaStage: "ADMIN_DISPUTE",
                        returnSlaDeadline: adminDeadline,
                    });
                    if (shipment) {
                        await TrackingEvent.create({
                            shipmentId: shipment.id,
                            eventType: "RETURN_DISPUTED",
                            eventLabel: "Sengketa Dieskalasi ke Admin (SLA Penawaran Habis)",
                            eventDescription: "Batas waktu respon penawaran parsial penjual (2x24 jam) berakhir tanpa kesepakatan. Kasus dialihkan otomatis ke Mediasi Admin TP Preneurs.",
                            source: "SYSTEM",
                            occurredAt: new Date(),
                        }).catch(() => { });
                    }
                    sweptCount++;
                }
                else if (status === "RETURN_IN_TRANSIT") {
                    // Seller did not inspect returned goods within SLA -> Auto Complete Refund
                    const refundAmount = Number(suborder.returnRequestedAmount) > 0
                        ? Number(suborder.returnRequestedAmount)
                        : Number(suborder.totalAmount);
                    await suborder.update({
                        returnStatus: "REFUNDED",
                        returnApprovedRefundAmount: refundAmount,
                        returnRefundTransferredAt: new Date(),
                        returnReceivedBySellerAt: new Date(),
                        returnSlaStage: null,
                        returnSlaDeadline: null,
                        returnSellerNotes: (suborder.returnSellerNotes ? suborder.returnSellerNotes + " | " : "") +
                            "[Sistem: Refund selesai otomatis karena batas waktu cek fisik barang retur 3x24 jam telah berakhir]",
                    });
                    if (shipment) {
                        await TrackingEvent.create({
                            shipmentId: shipment.id,
                            eventType: "REFUNDED",
                            eventLabel: "Refund Retur Selesai Otomatis (SLA Cek Fisik Habis)",
                            eventDescription: "Barang retur telah tiba di pihak penjual dan batas waktu inspeksi fisik (3x24 jam) telah berakhir tanpa sanggahan. Dana dikembalikan otomatis ke pembeli.",
                            source: "SYSTEM",
                            occurredAt: new Date(),
                        }).catch(() => { });
                    }
                    sweptCount++;
                }
            }
            catch (subErr) {
                console.error(`[sweepReturnSlaTimeouts] error processing suborder #${suborder.id}:`, subErr);
            }
        }
    }
    catch (error) {
        console.error("[sweepReturnSlaTimeouts] error running sweep:", error);
    }
    return sweptCount;
}
