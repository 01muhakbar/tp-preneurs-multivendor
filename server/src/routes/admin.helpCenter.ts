import { Router } from "express";
import {
  getAdminHelpSummary,
  seedDefaultHelpCenter,
  listAdminHelpCategories,
  createAdminHelpCategory,
  updateAdminHelpCategory,
  deleteAdminHelpCategory,
  listAdminHelpArticles,
  getAdminHelpArticleDetail,
  createAdminHelpArticle,
  updateAdminHelpArticle,
  updateAdminHelpArticleStatus,
  deleteAdminHelpArticle,
  listAdminHelpFeedbacks,
  deleteAdminHelpFeedback,
} from "../controllers/admin/adminHelpCenterController.js";

const router = Router();

router.get("/summary", getAdminHelpSummary);
router.post("/seed-defaults", seedDefaultHelpCenter);

router.get("/categories", listAdminHelpCategories);
router.post("/categories", createAdminHelpCategory);
router.put("/categories/:id", updateAdminHelpCategory);
router.delete("/categories/:id", deleteAdminHelpCategory);

router.get("/articles", listAdminHelpArticles);
router.get("/articles/:id", getAdminHelpArticleDetail);
router.post("/articles", createAdminHelpArticle);
router.put("/articles/:id", updateAdminHelpArticle);
router.patch("/articles/:id/status", updateAdminHelpArticleStatus);
router.delete("/articles/:id", deleteAdminHelpArticle);

router.get("/feedbacks", listAdminHelpFeedbacks);
router.delete("/feedbacks/:id", deleteAdminHelpFeedback);

export default router;
