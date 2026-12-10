import { DataTypes, Model, Optional, Sequelize } from "sequelize";

export type IpaymuCallbackBindingState = "BOUND" | "UNBOUND" | "AMBIGUOUS" | "RESOLVED";
export type IpaymuCallbackProcessingResult = "APPLIED" | "IGNORED" | "QUARANTINED" | "ERROR";
export type IpaymuCallbackSignatureState = "VALID" | "VERIFIED_BY_API" | "INVALID" | "NOT_CHECKED";

export interface IpaymuCallbackInboxAttributes {
  id: number;
  paymentAttemptId?: number | null;
  resolvedPaymentAttemptId?: number | null;
  trxIdRaw?: string | null;
  sidRaw?: string | null;
  referenceIdRaw: string;
  statusRaw: string;
  statusCodeRaw: string;
  viaRaw?: string | null;
  channelRaw?: string | null;
  totalRaw?: string | null;
  feeRaw?: string | null;
  paidOffRaw?: string | null;
  signatureState: IpaymuCallbackSignatureState;
  bindingState: IpaymuCallbackBindingState;
  processingResult: IpaymuCallbackProcessingResult;
  quarantineReason?: string | null;
  occurrenceKey: string;
  eventHash: string;
  rawBodyDigest: string;
  fieldValuesDigest: string;
  duplicateCount: number;
  firstReceivedAt?: Date;
  lastReceivedAt?: Date;
  resolvedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type IpaymuCallbackInboxCreationAttributes = Optional<
  IpaymuCallbackInboxAttributes,
  | "id"
  | "paymentAttemptId"
  | "resolvedPaymentAttemptId"
  | "trxIdRaw"
  | "sidRaw"
  | "viaRaw"
  | "channelRaw"
  | "totalRaw"
  | "feeRaw"
  | "paidOffRaw"
  | "signatureState"
  | "bindingState"
  | "processingResult"
  | "quarantineReason"
  | "duplicateCount"
  | "firstReceivedAt"
  | "lastReceivedAt"
  | "resolvedAt"
>;

export class IpaymuCallbackInbox
  extends Model<IpaymuCallbackInboxAttributes, IpaymuCallbackInboxCreationAttributes>
  implements IpaymuCallbackInboxAttributes
{
  declare id: number;
  declare paymentAttemptId?: number | null;
  declare resolvedPaymentAttemptId?: number | null;
  declare trxIdRaw?: string | null;
  declare sidRaw?: string | null;
  declare referenceIdRaw: string;
  declare statusRaw: string;
  declare statusCodeRaw: string;
  declare viaRaw?: string | null;
  declare channelRaw?: string | null;
  declare totalRaw?: string | null;
  declare feeRaw?: string | null;
  declare paidOffRaw?: string | null;
  declare signatureState: IpaymuCallbackSignatureState;
  declare bindingState: IpaymuCallbackBindingState;
  declare processingResult: IpaymuCallbackProcessingResult;
  declare quarantineReason?: string | null;
  declare occurrenceKey: string;
  declare eventHash: string;
  declare rawBodyDigest: string;
  declare fieldValuesDigest: string;
  declare duplicateCount: number;
  declare firstReceivedAt: Date;
  declare lastReceivedAt: Date;
  declare resolvedAt?: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  static associate(models: any) {
    IpaymuCallbackInbox.belongsTo(models.OrderPaymentAttempt, {
      foreignKey: { name: "paymentAttemptId", field: "payment_attempt_id" },
      as: "paymentAttempt",
    });
    IpaymuCallbackInbox.belongsTo(models.OrderPaymentAttempt, {
      foreignKey: { name: "resolvedPaymentAttemptId", field: "resolved_payment_attempt_id" },
      as: "resolvedPaymentAttempt",
    });
  }

  static initModel(sequelize: Sequelize) {
    return IpaymuCallbackInbox.init(
      {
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
      },
      {
        sequelize,
        modelName: "IpaymuCallbackInbox",
        tableName: "ipaymu_callback_inboxes",
        underscored: true,
      }
    );
  }
}
