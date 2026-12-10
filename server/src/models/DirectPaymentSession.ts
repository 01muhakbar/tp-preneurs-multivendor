import { DataTypes, Model, Optional, Sequelize } from "sequelize";

export type DirectChannelType = "QRIS" | "BANK" | "EWALLET";
export type DirectPaymentSessionStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELLED";

export interface DirectPaymentSessionAttributes {
  id: number;
  orderId: number;
  paymentAttemptId?: number | null;
  referenceCode: string;
  channelId: string;
  channelType: DirectChannelType;
  channelLabel: string;
  bankOrProviderCode?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  merchantName?: string | null;
  instructionText?: string | null;
  baseAmount: number;
  uniqueCode: number;
  payableAmount: number;
  activeAmountLock?: string | null;
  dynamicQrisPayload?: string | null;
  staticQrImageUrl?: string | null;
  status: DirectPaymentSessionStatus;
  settledBy?: "BRIDGE_WEBHOOK" | "ADMIN_MANUAL" | null;
  settledByUserId?: number | null;
  expiresAt: Date;
  paidAt?: Date | null;
  cancelledAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type DirectPaymentSessionCreationAttributes = Optional<
  DirectPaymentSessionAttributes,
  | "id"
  | "paymentAttemptId"
  | "bankOrProviderCode"
  | "accountNumber"
  | "accountName"
  | "merchantName"
  | "instructionText"
  | "uniqueCode"
  | "activeAmountLock"
  | "dynamicQrisPayload"
  | "staticQrImageUrl"
  | "status"
  | "settledBy"
  | "settledByUserId"
  | "paidAt"
  | "cancelledAt"
>;

export class DirectPaymentSession
  extends Model<DirectPaymentSessionAttributes, DirectPaymentSessionCreationAttributes>
  implements DirectPaymentSessionAttributes
{
  declare id: number;
  declare orderId: number;
  declare paymentAttemptId?: number | null;
  declare referenceCode: string;
  declare channelId: string;
  declare channelType: DirectChannelType;
  declare channelLabel: string;
  declare bankOrProviderCode?: string | null;
  declare accountNumber?: string | null;
  declare accountName?: string | null;
  declare merchantName?: string | null;
  declare instructionText?: string | null;
  declare baseAmount: number;
  declare uniqueCode: number;
  declare payableAmount: number;
  declare activeAmountLock?: string | null;
  declare dynamicQrisPayload?: string | null;
  declare staticQrImageUrl?: string | null;
  declare status: DirectPaymentSessionStatus;
  declare settledBy?: "BRIDGE_WEBHOOK" | "ADMIN_MANUAL" | null;
  declare settledByUserId?: number | null;
  declare expiresAt: Date;
  declare paidAt?: Date | null;
  declare cancelledAt?: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  static associate(models: any) {
    DirectPaymentSession.belongsTo(models.Order, {
      foreignKey: { name: "orderId", field: "order_id" },
      as: "order",
    });
    DirectPaymentSession.belongsTo(models.OrderPaymentAttempt, {
      foreignKey: { name: "paymentAttemptId", field: "payment_attempt_id" },
      as: "paymentAttempt",
    });
    if (models.DirectBridgeEvent) {
      DirectPaymentSession.hasMany(models.DirectBridgeEvent, {
        foreignKey: { name: "matchedSessionId", field: "matched_session_id" },
        as: "bridgeEvents",
      });
    }
  }

  static initModel(sequelize: Sequelize) {
    return DirectPaymentSession.init(
      {
        id: {
          type: DataTypes.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        orderId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          field: "order_id",
          references: { model: "orders", key: "id" },
        },
        paymentAttemptId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: true,
          field: "payment_attempt_id",
          references: { model: "order_payment_attempts", key: "id" },
        },
        referenceCode: {
          type: DataTypes.STRING(80),
          allowNull: false,
          unique: true,
          field: "reference_code",
        },
        channelId: {
          type: DataTypes.STRING(64),
          allowNull: false,
          field: "channel_id",
        },
        channelType: {
          type: DataTypes.ENUM("QRIS", "BANK", "EWALLET"),
          allowNull: false,
          defaultValue: "QRIS",
          field: "channel_type",
        },
        channelLabel: {
          type: DataTypes.STRING(120),
          allowNull: false,
          field: "channel_label",
        },
        bankOrProviderCode: {
          type: DataTypes.STRING(40),
          allowNull: true,
          field: "bank_or_provider_code",
        },
        accountNumber: {
          type: DataTypes.STRING(80),
          allowNull: true,
          field: "account_number",
        },
        accountName: {
          type: DataTypes.STRING(120),
          allowNull: true,
          field: "account_name",
        },
        merchantName: {
          type: DataTypes.STRING(120),
          allowNull: true,
          field: "merchant_name",
        },
        instructionText: {
          type: DataTypes.TEXT,
          allowNull: true,
          field: "instruction_text",
        },
        baseAmount: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          field: "base_amount",
        },
        uniqueCode: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          field: "unique_code",
        },
        payableAmount: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          field: "payable_amount",
        },
        activeAmountLock: {
          type: DataTypes.STRING(120),
          allowNull: true,
          unique: true,
          field: "active_amount_lock",
        },
        dynamicQrisPayload: {
          type: DataTypes.TEXT("long"),
          allowNull: true,
          field: "dynamic_qris_payload",
        },
        staticQrImageUrl: {
          type: DataTypes.TEXT("long"),
          allowNull: true,
          field: "static_qr_image_url",
        },
        status: {
          type: DataTypes.ENUM("PENDING", "PAID", "EXPIRED", "CANCELLED"),
          allowNull: false,
          defaultValue: "PENDING",
        },
        settledBy: {
          type: DataTypes.ENUM("BRIDGE_WEBHOOK", "ADMIN_MANUAL"),
          allowNull: true,
          field: "settled_by",
        },
        settledByUserId: {
          type: DataTypes.INTEGER.UNSIGNED,
          allowNull: true,
          field: "settled_by_user_id",
        },
        expiresAt: {
          type: DataTypes.DATE,
          allowNull: false,
          field: "expires_at",
        },
        paidAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: "paid_at",
        },
        cancelledAt: {
          type: DataTypes.DATE,
          allowNull: true,
          field: "cancelled_at",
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
      },
      {
        sequelize,
        modelName: "DirectPaymentSession",
        tableName: "direct_payment_sessions",
        underscored: true,
      }
    );
  }
}
