import { classifyApiMaintenanceScope, getEffectiveMaintenanceStatus, } from "../services/maintenance.service.js";
export async function maintenanceGateMiddleware(req, res, next) {
    try {
        const requestPath = req.originalUrl || `${req.baseUrl || ""}${req.path || ""}`;
        const scope = classifyApiMaintenanceScope(requestPath);
        if (!scope) {
            return next();
        }
        const status = await getEffectiveMaintenanceStatus();
        const scopeState = status[scope];
        if (!scopeState?.enabled) {
            return next();
        }
        if (scopeState.estimatedEndAt) {
            const endMs = Date.parse(scopeState.estimatedEndAt);
            if (Number.isFinite(endMs) && endMs > Date.now()) {
                const retryAfterSeconds = Math.max(60, Math.ceil((endMs - Date.now()) / 1000));
                res.setHeader("Retry-After", String(retryAfterSeconds));
            }
        }
        res.setHeader("Cache-Control", "no-store");
        return res.status(503).json({
            success: false,
            code: "MAINTENANCE_MODE",
            scope,
            message: scopeState.message,
            data: {
                scope,
                maintenance: scopeState,
                updatedAt: status.updatedAt,
            },
        });
    }
    catch (error) {
        console.error("[maintenanceGate] check failed, passing through:", error);
        return next();
    }
}
