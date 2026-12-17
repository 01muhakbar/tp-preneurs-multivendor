import { DataTypes, Model, Optional, Sequelize } from "sequelize";
import type { HelpArticle } from "./HelpArticle.js";

export interface HelpCategoryAttributes {
  id: number;
  slug: string;
  nameId: string;
  nameEn: string;
  descriptionId?: string | null;
  descriptionEn?: string | null;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

type HelpCategoryCreationAttributes = Optional<
  HelpCategoryAttributes,
  "id" | "descriptionId" | "descriptionEn" | "icon" | "sortOrder" | "isActive" | "createdAt" | "updatedAt"
>;

export class HelpCategory
  extends Model<HelpCategoryAttributes, HelpCategoryCreationAttributes>
  implements HelpCategoryAttributes
{
  declare id: number;
  declare slug: string;
  declare nameId: string;
  declare nameEn: string;
  declare descriptionId?: string | null;
  declare descriptionEn?: string | null;
  declare icon: string;
  declare sortOrder: number;
  declare isActive: boolean;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  declare articles?: HelpArticle[];

  static initModel(sequelize: Sequelize): typeof HelpCategory {
    HelpCategory.init(
      {
        id: {
          type: DataTypes.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        slug: {
          type: DataTypes.STRING(120),
          allowNull: false,
          unique: true,
        },
        nameId: {
          type: DataTypes.STRING(160),
          allowNull: false,
          field: "name_id",
        },
        nameEn: {
          type: DataTypes.STRING(160),
          allowNull: false,
          field: "name_en",
        },
        descriptionId: {
          type: DataTypes.TEXT,
          allowNull: true,
          field: "description_id",
        },
        descriptionEn: {
          type: DataTypes.TEXT,
          allowNull: true,
          field: "description_en",
        },
        icon: {
          type: DataTypes.STRING(64),
          allowNull: false,
          defaultValue: "CircleHelp",
        },
        sortOrder: {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: "sort_order",
        },
        isActive: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true,
          field: "is_active",
        },
      },
      {
        sequelize,
        modelName: "HelpCategory",
        tableName: "help_categories",
        underscored: true,
      }
    );

    return HelpCategory;
  }

  static associate(models: { HelpArticle: typeof HelpArticle }): void {
    HelpCategory.hasMany(models.HelpArticle, {
      foreignKey: "categoryId",
      as: "articles",
    });
  }
}

export default HelpCategory;
