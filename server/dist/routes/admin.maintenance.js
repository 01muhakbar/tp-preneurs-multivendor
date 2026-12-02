import { Router } from "express";
import { buildStoreSettingsContracts, ensureSettingsTable, getPersistedStoreSettings, mergeStoreSettingsForUpdate, resolveEffectiveMaintenanceContracts, upsertStoreSettings, } from "../services/storeSettings.js";
import { invalidateMaintenanceCache } from "../services/maintenance.service.js";
const router = Router();
const formatAdminMaintenancePayload = (storeSettings) => {
    const maintenance = storeSettings?.maintenance || {};
    const effective = resolveEffectiveMaintenanceContracts(maintenance);
    return {
        maintenance,
        effective: {
            clientActive: effective.client.effectiveEnabled,
            sellerActive: effective.seller.effectiveEnabled,
            clientScheduledExpired: Boolean(maintenance?.client?.enabled) && !effective.client.effectiveEnabled,
            sellerScheduledExpired: Boolean(maintenance?.seller?.enabled) && !effective.seller.effectiveEnabled,
        },
    };
};
router.get("/", async (_req, res) => {
    try {
        await ensureSettingsTable();
        const persisted = await getPersistedStoreSettings();
        const contract = buildStoreSettingsContracts(persisted);
        return res.json({
            success: true,
            data: formatAdminMaintenancePayload(contract.admin.storeSettings),
        });
    }
    catch (error) {
        console.error("[admin.maintenance][GET] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch maintenance settings.",
        });
    }
});
router.put("/", async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({
            success: false,
            message: "Invalid payload: body must be an object.",
        });
    }
    try {
        await ensureSettingsTable();
        const existing = await getPersistedStoreSettings();
        const incomingMaintenance = req.body &&
            typeof req.body.maintenance === "object" &&
            !Array.isArray(req.body.maintenance)
            ? req.body.maintenance
            : req.body;
        const actor = req.user || {};
        const storeSettings = mergeStoreSettingsForUpdate(existing, {
            maintenance: {
                ...incomingMaintenance,
                updatedAt: new Date().toISOString(),
                updatedByName: String(actor?.name || actor?.email || "Admin").trim(),
                updatedByEmail: String(actor?.email || "").trim(),
            },
        });
        await upsertStoreSettings(storeSettings);
        invalidateMaintenanceCache();
        const contract = buildStoreSettingsContracts(storeSettings);
        return res.json({
            success: true,
            data: formatAdminMaintenancePayload(contract.admin.storeSettings),
        });
    }
    catch (error) {
        console.error("[admin.maintenance][PUT] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update maintenance settings.",
        });
    }
});
export default router;
