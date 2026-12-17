import { DataTypes, Model, Optional, Sequelize } from "sequelize";
import type { HelpArticle } from "./HelpArticle.js";
import type { User } from "./User.js";

export interface HelpFeedbackAttributes {
  id: number;
  articleId: number;
  isHelpful: boolean;
  reason?: string | null;
  comment?: string | null;
  lang: string;
  userId?: number | null;
  visitorHash?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type HelpFeedbackCreationAttributes = Optional<
  HelpFeedbackAttributes,
  "id" | "reason" | "comment" | "lang" | "userId" | "visitorHash" | "createdAt" | "updatedAt"
>;

export class HelpFeedback
  extends Model<HelpFeedbackAttributes, HelpFeedbackCreationAttributes>
  implements HelpFeedbackAttributes
{
  declare id: number;
  declare articleId: number;
  declare isHelpful: boolean;
  declare reason?: string | null;
  declare comment?: string | null;
  declare lang: string;
  declare userId?: number | null;
  declare visitorHash?: string | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  declare article?: HelpArticle;
  declare user?: User;

  static initModel(sequelize: Sequelize): typeof HelpFeedback {
    HelpFeedback.init(
      {
        id: {
          type: DataTypes.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        articleId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          field: "article_id",
        },
        isHelpful: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          field: "is_helpful",
        },
        reason: {
          type: DataTypes.STRING(120),
          allowNull: true,
        },
        comment: {
          type: DataTypes.TEXT,
          allowNull: true,
        },
        lang: {
          type: DataTypes.STRING(10),
          allowNull: false,
          defaultValue: "id",
        },
        userId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: true,
          field: "user_id",
        },
        visitorHash: {
          type: DataTypes.STRING(64),
          allowNull: true,
          field: "visitor_hash",
        },
      },
      {
        sequelize,
        modelName: "HelpFeedback",
        tableName: "help_feedbacks",
        underscored: true,
      }
    );

    return HelpFeedback;
  }

  static associate(models: { HelpArticle: typeof HelpArticle; User: typeof User }): void {
    HelpFeedback.belongsTo(models.HelpArticle, {
      foreignKey: "articleId",
      as: "article",
    });
    HelpFeedback.belongsTo(models.User, {
      foreignKey: "userId",
      as: "user",
    });
  }
}

export default HelpFeedback;
