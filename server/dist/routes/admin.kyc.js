import { Router } from "express";
import { getAdminKycAuditDetail, listAdminKycAuditRequests, reviewAdminKycAudit, } from "../services/kycAudit.service.js";
const router = Router();
// GET /api/admin/kyc-requests
router.get("/kyc-requests", async (req, res) => {
    try {
        const page = Number(req.query?.page || 1);
        const limit = Number(req.query?.limit || 15);
        const status = String(req.query?.status || "ALL");
        const search = String(req.query?.search || "");
        const result = await listAdminKycAuditRequests({
            page,
            limit,
            status,
            search,
        });
        return res.json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        console.error("[admin/kyc-requests:list] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load KYC audit requests.",
        });
    }
});
// GET /api/admin/kyc-requests/:id
router.get("/kyc-requests/:id", async (req, res) => {
    try {
        const detail = await getAdminKycAuditDetail(String(req.params.id || ""));
        if (!detail) {
            return res.status(404).json({
                success: false,
                message: "KYC audit request not found.",
            });
        }
        return res.json({
            success: true,
            data: detail,
        });
    }
    catch (error) {
        console.error("[admin/kyc-requests:detail] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load KYC audit detail.",
        });
    }
});
// POST /api/admin/kyc-requests/:id/review
router.post("/kyc-requests/:id/review", async (req, res) => {
    try {
        const decisionRaw = String(req.body?.decision || "").trim().toLowerCase();
        if (!["approved", "rejected", "pending"].includes(decisionRaw)) {
            return res.status(400).json({
                success: false,
                message: "Invalid decision. Must be approved, rejected, or pending.",
            });
        }
        const adminUser = req.user;
        const outcome = await reviewAdminKycAudit({
            rawId: String(req.params.id || ""),
            decision: decisionRaw,
            reason: String(req.body?.reason || ""),
            adminUserId: adminUser?.id ? Number(adminUser.id) : null,
        });
        if ("notFound" in outcome && outcome.notFound) {
            return res.status(404).json({
                success: false,
                message: "KYC audit request not found.",
            });
        }
        if ("validationError" in outcome && outcome.validationError) {
            return res.status(400).json({
                success: false,
                message: outcome.validationError,
            });
        }
        return res.json({
            success: true,
            data: outcome.data,
        });
    }
    catch (error) {
        console.error("[admin/kyc-requests:review] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit KYC review decision.",
        });
    }
});
export default router;
