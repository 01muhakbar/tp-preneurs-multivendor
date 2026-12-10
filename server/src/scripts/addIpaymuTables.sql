-- ============================================================
-- Script SQL: Fondasi Payment Gateway iPaymu (Additive & Aman)
-- Jalankan via phpMyAdmin atau SSH MySQL di server produksi/dev
-- Tidak merusak data Duitku POP atau QRIS Manual yang sudah ada
-- ============================================================

-- 1. Perluas ENUM pada order_collection_claims
ALTER TABLE `order_collection_claims`
  MODIFY COLUMN `rail` ENUM('DUITKU_POP','IPAYMU','QRIS_STATIC') NOT NULL,
  MODIFY COLUMN `claim_source` ENUM('DUITKU_CREATE_INVOICE','IPAYMU_CREATE_PAYMENT','QRIS_FALLBACK','ADMIN_RECOVERY') NOT NULL;

-- 2. Perluas ENUM provider pada order_payment_attempts
ALTER TABLE `order_payment_attempts`
  MODIFY COLUMN `provider` ENUM('DUITKU','IPAYMU') NOT NULL DEFAULT 'DUITKU';

-- 3. Perluas ENUM channel & type pada payments
ALTER TABLE `payments`
  MODIFY COLUMN `payment_channel` ENUM('QRIS','DUITKU','IPAYMU') NOT NULL DEFAULT 'QRIS',
  MODIFY COLUMN `payment_type` ENUM('QRIS_STATIC','DUITKU_POP','IPAYMU_REDIRECT','IPAYMU_DIRECT') NOT NULL DEFAULT 'QRIS_STATIC';

-- 4. Buat tabel inbox callback khusus iPaymu
CREATE TABLE IF NOT EXISTS `ipaymu_callback_inboxes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `payment_attempt_id` INT UNSIGNED DEFAULT NULL,
  `resolved_payment_attempt_id` INT UNSIGNED DEFAULT NULL,
  `trx_id_raw` VARCHAR(128) DEFAULT NULL,
  `sid_raw` VARCHAR(192) DEFAULT NULL,
  `reference_id_raw` VARCHAR(128) NOT NULL,
  `status_raw` VARCHAR(64) NOT NULL,
  `status_code_raw` VARCHAR(40) NOT NULL,
  `via_raw` VARCHAR(40) DEFAULT NULL,
  `channel_raw` VARCHAR(64) DEFAULT NULL,
  `total_raw` VARCHAR(64) DEFAULT NULL,
  `fee_raw` VARCHAR(64) DEFAULT NULL,
  `paid_off_raw` VARCHAR(64) DEFAULT NULL,
  `signature_state` ENUM('VALID','VERIFIED_BY_API','INVALID','NOT_CHECKED') NOT NULL DEFAULT 'NOT_CHECKED',
  `binding_state` ENUM('BOUND','UNBOUND','AMBIGUOUS','RESOLVED') NOT NULL DEFAULT 'UNBOUND',
  `processing_result` ENUM('APPLIED','IGNORED','QUARANTINED','ERROR') NOT NULL DEFAULT 'QUARANTINED',
  `quarantine_reason` VARCHAR(120) DEFAULT NULL,
  `occurrence_key` CHAR(64) NOT NULL,
  `event_hash` CHAR(64) NOT NULL,
  `raw_body_digest` CHAR(64) NOT NULL,
  `field_values_digest` CHAR(64) NOT NULL,
  `duplicate_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `first_received_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_received_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ipaymu_inbox_occurrence_key` (`occurrence_key`),
  KEY `ipaymu_inbox_reference_idx` (`reference_id_raw`),
  KEY `ipaymu_inbox_trx_id_idx` (`trx_id_raw`),
  KEY `ipaymu_inbox_attempt_idx` (`payment_attempt_id`),
  CONSTRAINT `ici_attempt_fk` FOREIGN KEY (`payment_attempt_id`) REFERENCES `order_payment_attempts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ici_resolved_attempt_fk` FOREIGN KEY (`resolved_payment_attempt_id`) REFERENCES `order_payment_attempts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
