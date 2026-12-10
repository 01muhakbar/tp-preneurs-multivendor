-- ============================================================
-- Script SQL Cadangan: Platform Direct Pay (Self-Hosted)
-- Otomatis dijalankan oleh server/migrations/20261210150000-*.cjs
-- saat deploy di Hostinger. Aman dijalankan ulang jika perlu.
-- ============================================================

ALTER TABLE `order_collection_claims`
  MODIFY COLUMN `rail` ENUM('DUITKU_POP','IPAYMU','PLATFORM_DIRECT','QRIS_STATIC') NOT NULL,
  MODIFY COLUMN `claim_source` ENUM('DUITKU_CREATE_INVOICE','IPAYMU_CREATE_PAYMENT','PLATFORM_DIRECT_SESSION','QRIS_FALLBACK','ADMIN_RECOVERY') NOT NULL;

ALTER TABLE `order_payment_attempts`
  MODIFY COLUMN `provider` ENUM('DUITKU','IPAYMU','PLATFORM_DIRECT') NOT NULL DEFAULT 'DUITKU';

ALTER TABLE `payments`
  MODIFY COLUMN `payment_channel` ENUM('QRIS','DUITKU','IPAYMU','PLATFORM_DIRECT') NOT NULL DEFAULT 'QRIS',
  MODIFY COLUMN `payment_type` ENUM('QRIS_STATIC','DUITKU_POP','IPAYMU_REDIRECT','IPAYMU_DIRECT','DIRECT_QRIS_DYNAMIC','DIRECT_BANK_TRANSFER','DIRECT_EWALLET') NOT NULL DEFAULT 'QRIS_STATIC';

CREATE TABLE IF NOT EXISTS `direct_payment_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `payment_attempt_id` INT UNSIGNED DEFAULT NULL,
  `reference_code` VARCHAR(80) NOT NULL,
  `channel_id` VARCHAR(64) NOT NULL,
  `channel_type` ENUM('QRIS','BANK','EWALLET') NOT NULL DEFAULT 'QRIS',
  `channel_label` VARCHAR(120) NOT NULL,
  `bank_or_provider_code` VARCHAR(40) DEFAULT NULL,
  `account_number` VARCHAR(80) DEFAULT NULL,
  `account_name` VARCHAR(120) DEFAULT NULL,
  `merchant_name` VARCHAR(120) DEFAULT NULL,
  `instruction_text` TEXT DEFAULT NULL,
  `base_amount` BIGINT UNSIGNED NOT NULL,
  `unique_code` INT UNSIGNED NOT NULL DEFAULT 0,
  `payable_amount` BIGINT UNSIGNED NOT NULL,
  `active_amount_lock` VARCHAR(120) DEFAULT NULL,
  `dynamic_qris_payload` LONGTEXT DEFAULT NULL,
  `static_qr_image_url` LONGTEXT DEFAULT NULL,
  `status` ENUM('PENDING','PAID','EXPIRED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `settled_by` ENUM('BRIDGE_WEBHOOK','ADMIN_MANUAL') DEFAULT NULL,
  `settled_by_user_id` INT UNSIGNED DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `paid_at` DATETIME DEFAULT NULL,
  `cancelled_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dps_reference_code` (`reference_code`),
  UNIQUE KEY `dps_active_amount_lock` (`active_amount_lock`),
  KEY `dps_order_idx` (`order_id`),
  KEY `dps_status_payable_idx` (`status`, `payable_amount`),
  CONSTRAINT `dps_order_fk` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `dps_attempt_fk` FOREIGN KEY (`payment_attempt_id`) REFERENCES `order_payment_attempts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `direct_bridge_events` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `matched_session_id` INT UNSIGNED DEFAULT NULL,
  `device_id` VARCHAR(120) DEFAULT NULL,
  `app_package` VARCHAR(160) DEFAULT NULL,
  `channel_hint` VARCHAR(64) DEFAULT NULL,
  `title_raw` VARCHAR(255) DEFAULT NULL,
  `text_raw` TEXT DEFAULT NULL,
  `parsed_amount` BIGINT UNSIGNED DEFAULT NULL,
  `signature_state` ENUM('VALID','INVALID','NOT_CHECKED') NOT NULL DEFAULT 'NOT_CHECKED',
  `binding_state` ENUM('BOUND','UNMATCHED','AMBIGUOUS','RESOLVED') NOT NULL DEFAULT 'UNMATCHED',
  `processing_result` ENUM('APPLIED','IGNORED','QUARANTINED','ERROR') NOT NULL DEFAULT 'QUARANTINED',
  `quarantine_reason` VARCHAR(120) DEFAULT NULL,
  `occurrence_key` CHAR(64) NOT NULL,
  `raw_body_digest` CHAR(64) NOT NULL,
  `duplicate_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `received_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dbe_occurrence_key` (`occurrence_key`),
  KEY `dbe_session_idx` (`matched_session_id`),
  KEY `dbe_amount_idx` (`parsed_amount`),
  CONSTRAINT `dbe_session_fk` FOREIGN KEY (`matched_session_id`) REFERENCES `direct_payment_sessions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
