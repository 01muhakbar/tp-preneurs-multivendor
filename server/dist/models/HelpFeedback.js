import { DataTypes, Model } from "sequelize";
export class HelpFeedback extends Model {
    static initModel(sequelize) {
        HelpFeedback.init({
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
        }, {
            sequelize,
            modelName: "HelpFeedback",
            tableName: "help_feedbacks",
            underscored: true,
        });
        return HelpFeedback;
    }
    static associate(models) {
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
