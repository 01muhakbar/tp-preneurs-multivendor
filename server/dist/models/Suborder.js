import { DataTypes, Model } from "sequelize";
export class Suborder extends Model {
    static associate(models) {
        Suborder.belongsTo(models.Order, {
            foreignKey: { name: "orderId", field: "order_id" },
            as: "order",
        });
        Suborder.belongsTo(models.Store, {
            foreignKey: { name: "storeId", field: "store_id" },
            as: "store",
        });
        Suborder.belongsTo(models.StorePaymentProfile, {
            foreignKey: { name: "storePaymentProfileId", field: "store_payment_profile_id" },
            as: "paymentProfile",
        });
        Suborder.belongsTo(models.Coupon, {
            foreignKey: { name: "appliedCouponId", field: "applied_coupon_id" },
            as: "appliedCoupon",
        });
        Suborder.hasMany(models.SuborderItem, {
            foreignKey: { name: "suborderId", field: "suborder_id" },
            as: "items",
        });
        Suborder.hasMany(models.Payment, {
            foreignKey: { name: "suborderId", field: "suborder_id" },
            as: "payments",
        });
        Suborder.hasOne(models.Shipment, {
            foreignKey: { name: "suborderId", field: "suborder_id" },
            as: "shipment",
        });
    }
    static initModel(sequelize) {
        return Suborder.init({
            id: {
                type: DataTypes.INTEGER.UNSIGNED,
                autoIncrement: true,
                primaryKey: true,
            },
            orderId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                field: "order_id",
                references: {
                    model: "orders",
                    key: "id",
                },
            },
            suborderNumber: {
                type: DataTypes.STRING(120),
                allowNull: false,
                unique: true,
                field: "suborder_number",
            },
            storeId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: false,
                field: "store_id",
                references: {
                    model: "stores",
                    key: "id",
                },
            },
            storePaymentProfileId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "store_payment_profile_id",
                references: {
                    model: "store_payment_profiles",
                    key: "id",
                },
            },
            appliedCouponId: {
                type: DataTypes.INTEGER.UNSIGNED,
                allowNull: true,
                field: "applied_coupon_id",
                references: {
                    model: "coupons",
                    key: "id",
                },
            },
            appliedCouponCode: {
                type: DataTypes.STRING(120),
                allowNull: true,
                field: "applied_coupon_code",
            },
            appliedCouponScopeType: {
                type: DataTypes.ENUM("PLATFORM", "STORE"),
                allowNull: true,
                field: "applied_coupon_scope_type",
            },
            subtotalAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
                field: "subtotal_amount",
            },
            shippingAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
                defaultValue: 0,
                field: "shipping_amount",
            },
            serviceFeeAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
                defaultValue: 0,
                field: "service_fee_amount",
            },
            totalAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: false,
                field: "total_amount",
            },
            paymentMethod: {
                type: DataTypes.ENUM("QRIS", "DUITKU"),
                allowNull: false,
                defaultValue: "QRIS",
                field: "payment_method",
            },
            paymentStatus: {
                type: DataTypes.ENUM("UNPAID", "PENDING_CONFIRMATION", "PAID", "FAILED", "EXPIRED", "CANCELLED"),
                allowNull: false,
                defaultValue: "UNPAID",
                field: "payment_status",
            },
            fulfillmentStatus: {
                type: DataTypes.ENUM("UNFULFILLED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"),
                allowNull: false,
                defaultValue: "UNFULFILLED",
                field: "fulfillment_status",
            },
            returnStatus: {
                type: DataTypes.STRING(40),
                allowNull: false,
                defaultValue: "NONE",
                field: "return_status",
            },
            returnReason: {
                type: DataTypes.STRING(255),
                allowNull: true,
                field: "return_reason",
            },
            returnNotes: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "return_notes",
            },
            returnSolutionType: {
                type: DataTypes.STRING(40),
                allowNull: true,
                defaultValue: "REFUND_ONLY",
                field: "return_solution_type",
            },
            returnBankDetails: {
                type: DataTypes.STRING(255),
                allowNull: true,
                field: "return_bank_details",
            },
            returnRequestedAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: true,
                field: "return_requested_amount",
            },
            returnSellerOfferAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: true,
                field: "return_seller_offer_amount",
            },
            returnApprovedRefundAmount: {
                type: DataTypes.DECIMAL(12, 2),
                allowNull: true,
                field: "return_approved_refund_amount",
            },
            returnBuyerEvidence: {
                type: DataTypes.JSON,
                allowNull: true,
                field: "return_buyer_evidence",
            },
            returnSellerEvidence: {
                type: DataTypes.JSON,
                allowNull: true,
                field: "return_seller_evidence",
            },
            returnAdminInfoTarget: {
                type: DataTypes.STRING(40),
                allowNull: true,
                field: "return_admin_info_target",
            },
            returnAdminInfoNote: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "return_admin_info_note",
            },
            returnCourier: {
                type: DataTypes.STRING(100),
                allowNull: true,
                field: "return_courier",
            },
            returnTrackingNumber: {
                type: DataTypes.STRING(120),
                allowNull: true,
                field: "return_tracking_number",
            },
            returnShippedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_shipped_at",
            },
            returnReceivedBySellerAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_received_by_seller_at",
            },
            returnSlaDeadline: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_sla_deadline",
            },
            returnSlaStage: {
                type: DataTypes.STRING(50),
                allowNull: true,
                field: "return_sla_stage",
            },
            returnRefundTransferredAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_refund_transferred_at",
            },
            returnRefundProofUrl: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "return_refund_proof_url",
            },
            returnRequestedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_requested_at",
            },
            returnSellerNotes: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "return_seller_notes",
            },
            returnSellerRespondedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_seller_responded_at",
            },
            returnAdminNotes: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "return_admin_notes",
            },
            returnAdminDecidedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "return_admin_decided_at",
            },
            expiresAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "expires_at",
            },
            paidAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: "paid_at",
            },
            internalNotes: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: "internal_notes",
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
            modelName: "Suborder",
            tableName: "suborders",
            underscored: true,
        });
    }
}
