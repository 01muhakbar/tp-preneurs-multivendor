"use strict";

/**
 * Migration: Add Self-Hosted Platform Direct Pay foundation (QRIS Dynamic EMVCo,
 * Direct Bank/E-Wallet, Unique Amount Lock, Self-Hosted Bridge Webhook).
 * Additive and backward-compatible with Duitku POP, iPaymu, and legacy QRIS_STATIC.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Expand ENUM columns on existing payment tables
    await queryInterface.sequelize.query(`
      ALTER TABLE \`order_collection_claims\`
      MODIFY COLUMN \`rail\` ENUM('DUITKU_POP','IPAYMU','PLATFORM_DIRECT','QRIS_STATIC') NOT NULL,
      MODIFY COLUMN \`claim_source\` ENUM('DUITKU_CREATE_INVOICE','IPAYMU_CREATE_PAYMENT','PLATFORM_DIRECT_SESSION','QRIS_FALLBACK','ADMIN_RECOVERY') NOT NULL;
    `).catch(() => {});

    await queryInterface.sequelize.query(`
      ALTER TABLE \`order_payment_attempts\`
      MODIFY COLUMN \`provider\` ENUM('DUITKU','IPAYMU','PLATFORM_DIRECT') NOT NULL DEFAULT 'DUITKU';
    `).catch(() => {});

    await queryInterface.sequelize.query(`
      ALTER TABLE \`payments\`
      MODIFY COLUMN \`payment_channel\` ENUM('QRIS','DUITKU','IPAYMU','PLATFORM_DIRECT') NOT NULL DEFAULT 'QRIS',
      MODIFY COLUMN \`payment_type\` ENUM('QRIS_STATIC','DUITKU_POP','IPAYMU_REDIRECT','IPAYMU_DIRECT','DIRECT_QRIS_DYNAMIC','DIRECT_BANK_TRANSFER','DIRECT_EWALLET') NOT NULL DEFAULT 'QRIS_STATIC';
    `).catch(() => {});

    const existingTables = await queryInterface.showAllTables();
    const tableSet = new Set(
      existingTables.map((entry) =>
        typeof entry === "string" ? entry.toLowerCase() : String(entry?.tableName || "").toLowerCase()
      )
    );

    // 2. Create direct_payment_sessions table
    if (!tableSet.has("direct_payment_sessions")) {
      await queryInterface.createTable("direct_payment_sessions", {
        id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        order_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: { model: "orders", key: "id" },
          onDelete: "CASCADE",
        },
        payment_attempt_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: { model: "order_payment_attempts", key: "id" },
          onDelete: "SET NULL",
        },
        reference_code: { type: Sequelize.STRING(80), allowNull: false, unique: true },
        channel_id: { type: Sequelize.STRING(64), allowNull: false },
        channel_type: {
          type: Sequelize.ENUM("QRIS", "BANK", "EWALLET"),
          allowNull: false,
          defaultValue: "QRIS",
        },
        channel_label: { type: Sequelize.STRING(120), allowNull: false },
        bank_or_provider_code: { type: Sequelize.STRING(40), allowNull: true },
        account_number: { type: Sequelize.STRING(80), allowNull: true },
        account_name: { type: Sequelize.STRING(120), allowNull: true },
        merchant_name: { type: Sequelize.STRING(120), allowNull: true },
        instruction_text: { type: Sequelize.TEXT, allowNull: true },
        base_amount: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        unique_code: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        payable_amount: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false },
        active_amount_lock: { type: Sequelize.STRING(120), allowNull: true, unique: true },
        dynamic_qris_payload: { type: Sequelize.TEXT("long"), allowNull: true },
        static_qr_image_url: { type: Sequelize.TEXT("long"), allowNull: true },
        status: {
          type: Sequelize.ENUM("PENDING", "PAID", "EXPIRED", "CANCELLED"),
          allowNull: false,
          defaultValue: "PENDING",
        },
        settled_by: {
          type: Sequelize.ENUM("BRIDGE_WEBHOOK", "ADMIN_MANUAL"),
          allowNull: true,
        },
        settled_by_user_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        paid_at: { type: Sequelize.DATE, allowNull: true },
        cancelled_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      });
      await queryInterface.addIndex("direct_payment_sessions", ["order_id"], {
        name: "dps_order_idx",
      });
      await queryInterface.addIndex("direct_payment_sessions", ["status", "payable_amount"], {
        name: "dps_status_payable_idx",
      });
    }

    // 3. Create direct_bridge_events table
    if (!tableSet.has("direct_bridge_events")) {
      await queryInterface.createTable("direct_bridge_events", {
        id: { type: Sequelize.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        matched_session_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: { model: "direct_payment_sessions", key: "id" },
          onDelete: "SET NULL",
        },
        device_id: { type: Sequelize.STRING(120), allowNull: true },
        app_package: { type: Sequelize.STRING(160), allowNull: true },
        channel_hint: { type: Sequelize.STRING(64), allowNull: true },
        title_raw: { type: Sequelize.STRING(255), allowNull: true },
        text_raw: { type: Sequelize.TEXT, allowNull: true },
        parsed_amount: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        signature_state: {
          type: Sequelize.ENUM("VALID", "INVALID", "NOT_CHECKED"),
          allowNull: false,
          defaultValue: "NOT_CHECKED",
        },
        binding_state: {
          type: Sequelize.ENUM("BOUND", "UNMATCHED", "AMBIGUOUS", "RESOLVED"),
          allowNull: false,
          defaultValue: "UNMATCHED",
        },
        processing_result: {
          type: Sequelize.ENUM("APPLIED", "IGNORED", "QUARANTINED", "ERROR"),
          allowNull: false,
          defaultValue: "QUARANTINED",
        },
        quarantine_reason: { type: Sequelize.STRING(120), allowNull: true },
        occurrence_key: { type: Sequelize.CHAR(64), allowNull: false, unique: true },
        raw_body_digest: { type: Sequelize.CHAR(64), allowNull: false },
        duplicate_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        received_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        resolved_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      });
      await queryInterface.addIndex("direct_bridge_events", ["matched_session_id"], {
        name: "dbe_session_idx",
      });
      await queryInterface.addIndex("direct_bridge_events", ["parsed_amount"], {
        name: "dbe_amount_idx",
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("direct_bridge_events").catch(() => {});
    await queryInterface.dropTable("direct_payment_sessions").catch(() => {});
  },
};
