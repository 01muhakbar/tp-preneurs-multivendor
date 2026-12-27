import { DataTypes, Model } from "sequelize";
class MediaAsset extends Model {
    static initModel(sequelize) {
        MediaAsset.init({
            id: {
                type: DataTypes.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            storageKey: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true,
                field: "storage_key",
            },
            mimeType: {
                type: DataTypes.STRING(100),
                allowNull: false,
                field: "mime_type",
            },
            byteSize: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                field: "byte_size",
            },
            dataBase64: {
                type: DataTypes.TEXT("long"),
                allowNull: false,
                field: "data_base64",
            },
            uploadedByUserId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "uploaded_by_user_id",
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                field: "created_at",
            },
            updatedAt: {
                type: DataTypes.DATE,
                allowNull: false,
                field: "updated_at",
            },
        }, {
            sequelize,
            modelName: "MediaAsset",
            tableName: "media_assets",
            underscored: true,
            indexes: [
                {
                    unique: true,
                    fields: ["storage_key"],
                },
            ],
        });
    }
}
export { MediaAsset };
