import { DataTypes, Model } from "sequelize";
export class IpaymuCallbackInbox extends Model {
    static associate(models) {
        IpaymuCallbackInbox.belongsTo(models.OrderPaymentAttempt, {
            foreignKey: { name: "paymentAttemptId", field: "payment_attempt_id" },
            as: "paymentAttempt",
        });
        IpaymuCallbackInbox.belongsTo(models.OrderPaymentAttempt, {
            foreignKey: { name: "resolvedPaymentAttemptId", field: "resolved_payment_attempt_id" },
            as: "resolvedPaymentAttempt",
        });
    }
    static initModel(sequelize) {
        return IpaymuCallbackInbox.init({
            id: {
                type: DataTypes.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            paymentAttemptId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "payment_attempt_id",
                references: {
                    model: "order_payment_attempts",
                    key: "id",
                },
            },
            resolvedPaymentAttemptId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "resolved_payment_attempt_id",
                references: {
                    model: "order_payment_attempts",
                    key: "id",
                },
            },
            trxIdRaw: {
                type: DataTypes.STRING(128),
                allowNull: true,
                field: "trx_id_raw",
            },
            sidRaw: {
                type: DataTypes.STRING(192),
                allowNull: true,
                field: "sid_raw",
            },
            referenceIdRaw: {
                type: DataTypes.STRING(128),
                allowNull: false,
                field: "reference_id_raw",
            },
            statusRaw: {
                type: DataTypes.STRING(64),
                allowNull: false,
                field: "status_raw",
            },
            statusCodeRaw: {
                type: DataTypes.STRING(40),
                allowNull: false,
                field: "status_code_raw",
            },
            viaRaw: {
                type: DataTypes.STRING(40),
                allowNull: true,
                field: "via_raw",
            },
            channelRaw: {
                type: DataTypes.STRING(64),
                allowNull: true,
                field: "channel_raw",
            },
            totalRaw: {
                type: DataTypes.STRING(64),
                allowNull: true,
                field: "total_raw",
            },
            feeRaw: {
                type: DataTypes.STRING(64),
                allowNull: true,
                field: "fee_raw",
            },
            paidOffRaw: {
                type: DataTypes.STRING(64),
                allowNull: true,
                field: "paid_off_raw",
            },
            signatureState: {
                type: DataTypes.ENUM("VALID", "VERIFIED_BY_API", "INVALID", "NOT_CHECKED"),
                allowNull: false,
                defaultValue: "NOT_CHECKED",
                field: "signature_state",
            },
            bindingState: {
                type: DataTypes.ENUM("BOUND", "UNBOUND", "AMBIGUOUS", "RESOLVED"),
                allowNull: false,
                defaultValue: "UNBOUND",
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
            eventHash: {
                type: DataTypes.CHAR(64),
                allowNull: false,
                field: "event_hash",
            },
            rawBodyDigest: {
                type: DataTypes.CHAR(64),
                allowNull: false,
                field: "raw_body_digest",
            },
            fieldValuesDigest: {
                type: DataTypes.CHAR(64),
                allowNull: false,
                field: "field_values_digest",
            },
            duplicateCount: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                field: "duplicate_count",
            },
            firstReceivedAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                field: "first_received_at",
            },
            lastReceivedAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                field: "last_received_at",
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
            modelName: "IpaymuCallbackInbox",
            tableName: "ipaymu_callback_inboxes",
            underscored: true,
        });
    }
}
