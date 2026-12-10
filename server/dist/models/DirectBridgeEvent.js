import { DataTypes, Model } from "sequelize";
export class DirectBridgeEvent extends Model {
    static associate(models) {
        if (models.DirectPaymentSession) {
            DirectBridgeEvent.belongsTo(models.DirectPaymentSession, {
                foreignKey: { name: "matchedSessionId", field: "matched_session_id" },
                as: "matchedSession",
            });
        }
    }
    static initModel(sequelize) {
        return DirectBridgeEvent.init({
            id: {
                type: DataTypes.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            matchedSessionId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "matched_session_id",
                references: { model: "direct_payment_sessions", key: "id" },
            },
            deviceId: {
                type: DataTypes.STRING(120),
                allowNull: true,
                field: "device_id",
            },
            appPackage: {
                type: DataTypes.STRING(160),
                allowNull: true,
                field: "app_package",
            },
            channelHint: {
                type: DataTypes.STRING(64),
                allowNull: true,
                field: "channel_hint",
            },
            titleRaw: {
                type: DataTypes.STRING(255),
                allowNull: true,
                field: "title_raw",
            },
            textRaw: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "text_raw",
            },
            parsedAmount: {
                type: DataTypes.BIGINT.UNSIGNED,
                allowNull: true,
                field: "parsed_amount",
            },
            signatureState: {
                type: DataTypes.ENUM("VALID", "INVALID", "NOT_CHECKED"),
                allowNull: false,
                defaultValue: "NOT_CHECKED",
                field: "signature_state",
            },
            bindingState: {
                type: DataTypes.ENUM("BOUND", "UNMATCHED", "AMBIGUOUS", "RESOLVED"),
                allowNull: false,
                defaultValue: "UNMATCHED",
                field: "binding_state",
            },
            processingResult: {
                type: DataTypes.ENUM("APPLIED", "IGNORED", "QUARANTINED", "ERROR"),
                allowNull: false,
                defaultValue: "QUARANTINED",
                field: "processing_result",
            },
            quarantineReason: {
                type: DataTypes.STRING(120),
                allowNull: true,
                field: "quarantine_reason",
            },
            occurrenceKey: {
                type: DataTypes.CHAR(64),
                allowNull: false,
                unique: true,
                field: "occurrence_key",
            },
            rawBodyDigest: {
                type: DataTypes.CHAR(64),
                allowNull: false,
                field: "raw_body_digest",
            },
            duplicateCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                field: "duplicate_count",
            },
            receivedAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                field: "received_at",
            },
            resolvedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "resolved_at",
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
            modelName: "DirectBridgeEvent",
            tableName: "direct_bridge_events",
            underscored: true,
        });
    }
}
