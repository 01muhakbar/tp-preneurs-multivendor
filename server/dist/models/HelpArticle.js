import { DataTypes, Model } from "sequelize";
export class HelpArticle extends Model {
    static initModel(sequelize) {
        HelpArticle.init({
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
        }, {
            sequelize,
            modelName: "HelpArticle",
            tableName: "help_articles",
            underscored: true,
        });
        return HelpArticle;
    }
    static associate(models) {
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
