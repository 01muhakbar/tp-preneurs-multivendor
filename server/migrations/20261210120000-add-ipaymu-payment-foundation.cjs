"use strict";

/**
 * Migration: Add iPaymu Payment Gateway foundation (additive, backward-compatible).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Expand ENUM columns on existing payment tables
    await queryInterface.sequelize.query(`
      ALTER TABLE \`order_collection_claims\`
      MODIFY COLUMN \`rail\` ENUM('DUITKU_POP','IPAYMU','QRIS_STATIC') NOT NULL,
      MODIFY COLUMN \`claim_source\` ENUM('DUITKU_CREATE_INVOICE','IPAYMU_CREATE_PAYMENT','QRIS_FALLBACK','ADMIN_RECOVERY') NOT NULL;
    `).catch(() => {});

    await queryInterface.sequelize.query(`
      ALTER TABLE \`order_payment_attempts\`
      MODIFY COLUMN \`provider\` ENUM('DUITKU','IPAYMU') NOT NULL DEFAULT 'DUITKU';
    `).catch(() => {});

    await queryInterface.sequelize.query(`
      ALTER TABLE \`payments\`
      MODIFY COLUMN \`payment_channel\` ENUM('QRIS','DUITKU','IPAYMU') NOT NULL DEFAULT 'QRIS',
      MODIFY COLUMN \`payment_type\` ENUM('QRIS_STATIC','DUITKU_POP','IPAYMU_REDIRECT','IPAYMU_DIRECT') NOT NULL DEFAULT 'QRIS_STATIC';
    `).catch(() => {});

    // 2. Create ipaymu_callback_inboxes table
    const existingTables = await queryInterface.showAllTables();
    const tableSet = new Set(
      existingTables.map((entry) =>
        typeof entry === "string" ? entry.toLowerCase() : String(entry?.tableName || "").toLowerCase()
      )
    );
    if (!tableSet.has("ipaymu_callback_inboxes")) {
      await queryInterface.createTable("ipaymu_callback_inboxes", {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
        },
        payment_attempt_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: { model: "order_payment_attempts", key: "id" },
          onDelete: "SET NULL",
        },
        resolved_payment_attempt_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: { model: "order_payment_attempts", key: "id" },
          onDelete: "SET NULL",
        },
        trx_id_raw: { type: Sequelize.STRING(128), allowNull: true },
        sid_raw: { type: Sequelize.STRING(192), allowNull: true },
        reference_id_raw: { type: Sequelize.STRING(128), allowNull: false },
        status_raw: { type: Sequelize.STRING(64), allowNull: false },
        status_code_raw: { type: Sequelize.STRING(40), allowNull: false },
        via_raw: { type: Sequelize.STRING(40), allowNull: true },
        channel_raw: { type: Sequelize.STRING(64), allowNull: true },
        total_raw: { type: Sequelize.STRING(64), allowNull: true },
        fee_raw: { type: Sequelize.STRING(64), allowNull: true },
        paid_off_raw: { type: Sequelize.STRING(64), allowNull: true },
        signature_state: {
          type: Sequelize.ENUM("VALID", "VERIFIED_BY_API", "INVALID", "NOT_CHECKED"),
          allowNull: false,
          defaultValue: "NOT_CHECKED",
        },
        binding_state: {
          type: Sequelize.ENUM("BOUND", "UNBOUND", "AMBIGUOUS", "RESOLVED"),
          allowNull: false,
          defaultValue: "UNBOUND",
        },
        processing_result: {
          type: Sequelize.ENUM("APPLIED", "IGNORED", "QUARANTINED", "ERROR"),
          allowNull: false,
          defaultValue: "QUARANTINED",
        },
        quarantine_reason: { type: Sequelize.STRING(120), allowNull: true },
        occurrence_key: { type: Sequelize.CHAR(64), allowNull: false, unique: true },
        event_hash: { type: Sequelize.CHAR(64), allowNull: false },
        raw_body_digest: { type: Sequelize.CHAR(64), allowNull: false },
        field_values_digest: { type: Sequelize.CHAR(64), allowNull: false },
        duplicate_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        first_received_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        last_received_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        resolved_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      });
      await queryInterface.addIndex("ipaymu_callback_inboxes", ["reference_id_raw"], {
        name: "ipaymu_inbox_reference_idx",
      });
      await queryInterface.addIndex("ipaymu_callback_inboxes", ["trx_id_raw"], {
        name: "ipaymu_inbox_trx_id_idx",
      });
      await queryInterface.addIndex("ipaymu_callback_inboxes", ["payment_attempt_id"], {
        name: "ipaymu_inbox_attempt_idx",
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("ipaymu_callback_inboxes").catch(() => {});
  },
};
