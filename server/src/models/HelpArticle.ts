import { DataTypes, Model, Optional, Sequelize } from "sequelize";
import type { HelpCategory } from "./HelpCategory.js";
import type { HelpFeedback } from "./HelpFeedback.js";
import type { User } from "./User.js";

export type HelpArticleStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface HelpArticleAttributes {
  id: number;
  categoryId: number;
  slug: string;
  tagId?: string | null;
  tagEn?: string | null;
  titleId: string;
  titleEn: string;
  summaryId?: string | null;
  summaryEn?: string | null;
  contentHtmlId: string;
  contentHtmlEn: string;
  keywords?: string | null;
  ctaLabelId?: string | null;
  ctaLabelEn?: string | null;
  ctaUrl?: string | null;
  sortOrder: number;
  isFeatured: boolean;
  status: HelpArticleStatus;
  viewCount: number;
  helpfulYesCount: number;
  helpfulNoCount: number;
  publishedAt?: Date | null;
  createdBy?: number | null;
  updatedBy?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type HelpArticleCreationAttributes = Optional<
  HelpArticleAttributes,
  | "id"
  | "tagId"
  | "tagEn"
  | "summaryId"
  | "summaryEn"
  | "keywords"
  | "ctaLabelId"
  | "ctaLabelEn"
  | "ctaUrl"
  | "sortOrder"
  | "isFeatured"
  | "status"
  | "viewCount"
  | "helpfulYesCount"
  | "helpfulNoCount"
  | "publishedAt"
  | "createdBy"
  | "updatedBy"
  | "createdAt"
  | "updatedAt"
>;

export class HelpArticle
  extends Model<HelpArticleAttributes, HelpArticleCreationAttributes>
  implements HelpArticleAttributes
{
  declare id: number;
  declare categoryId: number;
  declare slug: string;
  declare tagId?: string | null;
  declare tagEn?: string | null;
  declare titleId: string;
  declare titleEn: string;
  declare summaryId?: string | null;
  declare summaryEn?: string | null;
  declare contentHtmlId: string;
  declare contentHtmlEn: string;
  declare keywords?: string | null;
  declare ctaLabelId?: string | null;
  declare ctaLabelEn?: string | null;
  declare ctaUrl?: string | null;
  declare sortOrder: number;
  declare isFeatured: boolean;
  declare status: HelpArticleStatus;
  declare viewCount: number;
  declare helpfulYesCount: number;
  declare helpfulNoCount: number;
  declare publishedAt?: Date | null;
  declare createdBy?: number | null;
  declare updatedBy?: number | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  declare category?: HelpCategory;
  declare feedbacks?: HelpFeedback[];
  declare author?: User;
  declare editor?: User;

  static initModel(sequelize: Sequelize): typeof HelpArticle {
    HelpArticle.init(
      {
        id: {
          type: DataTypes.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        categoryId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          field: "category_id",
        },
        slug: {
          type: DataTypes.STRING(180),
          allowNull: false,
          unique: true,
        },
        tagId: {
          type: DataTypes.STRING(80),
          allowNull: true,
          field: "tag_id",
        },
        tagEn: {
          type: DataTypes.STRING(80),
          allowNull: true,
          field: "tag_en",
        },
        titleId: {
          type: DataTypes.STRING(255),
          allowNull: false,
          field: "title_id",
        },
        titleEn: {
          type: DataTypes.STRING(255),
          allowNull: false,
          field: "title_en",
        },
        summaryId: {
          type: DataTypes.TEXT,
          allowNull: true,
          field: "summary_id",
        },
        summaryEn: {
          type: DataTypes.TEXT,
          allowNull: true,
          field: "summary_en",
        },
        contentHtmlId: {
          type: DataTypes.TEXT("medium"),
          allowNull: false,
          field: "content_html_id",
        },
        contentHtmlEn: {
          type: DataTypes.TEXT("medium"),
          allowNull: false,
          field: "content_html_en",
        },
        keywords: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        ctaLabelId: {
          type: DataTypes.STRING(120),
          allowNull: true,
          field: "cta_label_id",
        },
        ctaLabelEn: {
          type: DataTypes.STRING(120),
          allowNull: true,
          field: "cta_label_en",
        },
        ctaUrl: {
          type: DataTypes.STRING(255),
          allowNull: true,
          field: "cta_url",
        },
        sortOrder: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: "sort_order",
        },
        isFeatured: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false,
          field: "is_featured",
        },
        status: {
          type: DataTypes.ENUM("DRAFT", "PUBLISHED", "ARCHIVED"),
          allowNull: false,
          defaultValue: "PUBLISHED",
        },
        viewCount: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          field: "view_count",
        },
        helpfulYesCount: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          field: "helpful_yes_count",
        },
        helpfulNoCount: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          field: "helpful_no_count",
        },
        publishedAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: "published_at",
        },
        createdBy: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: true,
          field: "created_by",
        },
        updatedBy: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: true,
          field: "updated_by",
        },
      },
      {
        sequelize,
        modelName: "HelpArticle",
        tableName: "help_articles",
        underscored: true,
      }
    );

    return HelpArticle;
  }

  static associate(models: {
    HelpCategory: typeof HelpCategory;
    HelpFeedback: typeof HelpFeedback;
    User: typeof User;
  }): void {
    HelpArticle.belongsTo(models.HelpCategory, {
      foreignKey: "categoryId",
      as: "category",
    });
    HelpArticle.hasMany(models.HelpFeedback, {
      foreignKey: "articleId",
      as: "feedbacks",
    });
    HelpArticle.belongsTo(models.User, {
      foreignKey: "createdBy",
      as: "author",
    });
    HelpArticle.belongsTo(models.User, {
      foreignKey: "updatedBy",
      as: "editor",
    });
  }
}

export default HelpArticle;
