import { DataTypes, Model } from "sequelize";
export class HelpCategory extends Model {
    static initModel(sequelize) {
        HelpCategory.init({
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
        }, {
            sequelize,
            modelName: "HelpCategory",
            tableName: "help_categories",
            underscored: true,
        });
        return HelpCategory;
    }
    static associate(models) {
        HelpCategory.hasMany(models.HelpArticle, {
            foreignKey: "categoryId",
            as: "articles",
        });
    }
}
export default HelpCategory;
