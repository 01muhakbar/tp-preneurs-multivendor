import { Router } from "express";
import { buildStoreSettingsContracts, ensureSettingsTable, getPersistedStoreSettings, } from "../services/storeSettings.js";
const router = Router();
router.get("/", async (_req, res, next) => {
    try {
        await ensureSettingsTable();
        const persisted = await getPersistedStoreSettings();
        const contract = buildStoreSettingsContracts(persisted);
        res.set({
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
            Pragma: "no-cache",
            Expires: "0",
        });
        return res.json({
            success: true,
            data: {
                storeSettings: contract.public.storeSettings,
            },
        });
    }
    catch (error) {
        return next(error);
    }
});
export default router;
