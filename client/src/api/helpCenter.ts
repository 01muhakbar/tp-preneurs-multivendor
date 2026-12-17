import { api } from "./axios.ts";

export type HelpArticleStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface HelpArticleSummary {
  id: number;
  categoryId: number;
  slug: string;
  tagId: string;
  tagEn: string;
  titleId: string;
  titleEn: string;
  summaryId: string;
  summaryEn: string;
  sortOrder?: number;
  isFeatured?: boolean;
  status?: HelpArticleStatus;
  viewCount: number;
  helpfulYesCount?: number;
  helpfulNoCount?: number;
  updatedAt: string;
  category?: {
    id: number;
    slug: string;
    nameId: string;
    nameEn: string;
    icon: string;
    isActive?: boolean;
  };
}

export interface HelpArticleDetail extends HelpArticleSummary {
  contentHtmlId: string;
  contentHtmlEn: string;
  keywords: string;
  ctaLabelId: string;
  ctaLabelEn: string;
  ctaUrl: string;
  helpfulYesCount: number;
  helpfulNoCount: number;
  publishedAt?: string | null;
}

export interface HelpCategoryItem {
  id: number;
  slug: string;
  nameId: string;
  nameEn: string;
  descriptionId: string;
  descriptionEn: string;
  icon: string;
  sortOrder: number;
  isActive?: boolean;
  articleCount: number;
  publishedCount?: number;
  articles?: HelpArticleSummary[];
  createdAt?: string;
  updatedAt?: string;
}

export interface HelpFeedbackItem {
  id: number;
  articleId: number;
  isHelpful: boolean;
  reason?: string | null;
  comment?: string | null;
  lang: string;
  userId?: number | null;
  createdAt: string;
  article?: {
    id: number;
    slug: string;
    titleId: string;
    titleEn: string;
    tagId?: string | null;
    tagEn?: string | null;
  } | null;
  user?: {
    id: number;
    name: string;
    email: string;
  } | null;
}

export interface HelpCenterOverviewData {
  categories: HelpCategoryItem[];
  featuredArticles: HelpArticleSummary[];
  popularTags: {
    id: string[];
    en: string[];
  };
}

export interface AdminHelpSummaryData {
  totalCategories: number;
  activeCategories: number;
  totalArticles: number;
  publishedArticles: number;
  draftArticles: number;
  archivedArticles: number;
  totalViews: number;
  totalFeedbacks: number;
  helpfulFeedbacks: number;
  notHelpfulFeedbacks: number;
  helpfulRate: number;
}

// ---------------------------------------------------------------------------
// PUBLIC ENDPOINTS
// ---------------------------------------------------------------------------
export async function fetchHelpCenterOverview(): Promise<HelpCenterOverviewData> {
  const res = await api.get("/help-center/overview");
  return res.data?.data;
}

export async function searchHelpCenterArticles(params: {
  q?: string;
  category?: string;
  limit?: number;
}): Promise<{ items: HelpArticleSummary[]; query: string; total: number }> {
  const res = await api.get("/help-center/search", { params });
  return res.data?.data;
}

export async function fetchHelpCategoryBySlug(slug: string): Promise<HelpCategoryItem> {
  const res = await api.get(`/help-center/categories/${encodeURIComponent(slug)}`);
  return res.data?.data;
}

export async function fetchHelpArticleBySlug(
  slug: string
): Promise<{ article: HelpArticleDetail; relatedArticles: HelpArticleSummary[] }> {
  const res = await api.get(`/help-center/articles/${encodeURIComponent(slug)}`);
  return res.data?.data;
}

export async function submitHelpArticleFeedback(
  slug: string,
  payload: {
    isHelpful: boolean;
    reason?: string;
    comment?: string;
    lang?: "id" | "en";
  }
): Promise<{
  feedbackId: number;
  alreadySubmitted: boolean;
  helpfulYesCount: number;
  helpfulNoCount: number;
}> {
  const res = await api.post(
    `/help-center/articles/${encodeURIComponent(slug)}/feedback`,
    payload
  );
  return res.data?.data;
}

// ---------------------------------------------------------------------------
// ADMIN ENDPOINTS
// ---------------------------------------------------------------------------
export async function fetchAdminHelpSummary(): Promise<AdminHelpSummaryData> {
  const res = await api.get("/admin/help-center/summary");
  return res.data?.data;
}

export async function seedAdminHelpDefaults(): Promise<{
  categoriesCreated: number;
  articlesCreated: number;
}> {
  const res = await api.post("/admin/help-center/seed-defaults");
  return res.data?.data;
}

export async function fetchAdminHelpCategories(): Promise<HelpCategoryItem[]> {
  const res = await api.get("/admin/help-center/categories");
  return res.data?.data?.items || [];
}

export async function createAdminHelpCategory(payload: {
  slug?: string;
  nameId: string;
  nameEn: string;
  descriptionId?: string;
  descriptionEn?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<HelpCategoryItem> {
  const res = await api.post("/admin/help-center/categories", payload);
  return res.data?.data;
}

export async function updateAdminHelpCategory(
  id: number | string,
  payload: Partial<{
    slug: string;
    nameId: string;
    nameEn: string;
    descriptionId: string;
    descriptionEn: string;
    icon: string;
    sortOrder: number;
    isActive: boolean;
  }>
): Promise<HelpCategoryItem> {
  const res = await api.put(`/admin/help-center/categories/${id}`, payload);
  return res.data?.data;
}

export async function deleteAdminHelpCategory(id: number | string): Promise<{ id: number; deleted: boolean }> {
  const res = await api.delete(`/admin/help-center/categories/${id}`);
  return res.data?.data;
}

export async function fetchAdminHelpArticles(params: {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number | string;
  status?: string;
  featured?: string;
} = {}): Promise<{
  items: HelpArticleDetail[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const res = await api.get("/admin/help-center/articles", { params });
  return res.data?.data;
}

export async function fetchAdminHelpArticleDetail(id: number | string): Promise<HelpArticleDetail> {
  const res = await api.get(`/admin/help-center/articles/${id}`);
  return res.data?.data;
}

export async function createAdminHelpArticle(payload: {
  categoryId: number;
  slug?: string;
  tagId?: string;
  tagEn?: string;
  titleId: string;
  titleEn: string;
  summaryId?: string;
  summaryEn?: string;
  contentHtmlId: string;
  contentHtmlEn: string;
  keywords?: string;
  ctaLabelId?: string;
  ctaLabelEn?: string;
  ctaUrl?: string;
  sortOrder?: number;
  isFeatured?: boolean;
  status?: HelpArticleStatus;
}): Promise<HelpArticleDetail> {
  const res = await api.post("/admin/help-center/articles", payload);
  return res.data?.data;
}

export async function updateAdminHelpArticle(
  id: number | string,
  payload: Partial<{
    categoryId: number;
    slug: string;
    tagId: string;
    tagEn: string;
    titleId: string;
    titleEn: string;
    summaryId: string;
    summaryEn: string;
    contentHtmlId: string;
    contentHtmlEn: string;
    keywords: string;
    ctaLabelId: string;
    ctaLabelEn: string;
    ctaUrl: string;
    sortOrder: number;
    isFeatured: boolean;
    status: HelpArticleStatus;
  }>
): Promise<HelpArticleDetail> {
  const res = await api.put(`/admin/help-center/articles/${id}`, payload);
  return res.data?.data;
}

export async function updateAdminHelpArticleStatus(
  id: number | string,
  status: HelpArticleStatus
): Promise<HelpArticleDetail> {
  const res = await api.patch(`/admin/help-center/articles/${id}/status`, { status });
  return res.data?.data;
}

export async function deleteAdminHelpArticle(id: number | string): Promise<{ id: number; deleted: boolean }> {
  const res = await api.delete(`/admin/help-center/articles/${id}`);
  return res.data?.data;
}

export async function fetchAdminHelpFeedbacks(params: {
  page?: number;
  limit?: number;
  isHelpful?: string;
  articleId?: number | string;
  search?: string;
} = {}): Promise<{
  items: HelpFeedbackItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const res = await api.get("/admin/help-center/feedbacks", { params });
  return res.data?.data;
}

export async function deleteAdminHelpFeedback(id: number | string): Promise<{ id: number; deleted: boolean }> {
  const res = await api.delete(`/admin/help-center/feedbacks/${id}`);
  return res.data?.data;
}
