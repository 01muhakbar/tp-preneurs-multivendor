import { Router } from "express";
import {
  getHelpCenterOverview,
  searchHelpArticles,
  getHelpCategoryBySlug,
  getHelpArticleBySlug,
  submitHelpArticleFeedback,
} from "../controllers/helpCenterController.js";

const router = Router();

router.get("/overview", getHelpCenterOverview);
router.get("/search", searchHelpArticles);
router.get("/categories/:slug", getHelpCategoryBySlug);
router.get("/articles/:slug", getHelpArticleBySlug);
router.post("/articles/:slug/feedback", submitHelpArticleFeedback);

export default router;
