-- Manual DDL for feature pages.
-- This repository currently has no migration framework.
-- Execute this file manually against the same database used by the API and ETL.

CREATE TABLE IF NOT EXISTS `page_material_manual_classification` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `canonicalMaterialName` VARCHAR(512) NOT NULL,
  `primaryMaterialName` VARCHAR(512) NULL,
  `editorName` VARCHAR(255) NULL,
  `copywriterName` VARCHAR(255) NULL,
  `manualType` VARCHAR(255) NULL,
  `remark` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_material_manual_classification_material` (`canonicalMaterialName`),
  KEY `idx_material_manual_classification_updated_at` (`updatedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `page_kpi_target_config` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `targetMonth` VARCHAR(7) NOT NULL,
  `selectedType` VARCHAR(255) NOT NULL,
  `selectedModule` VARCHAR(255) NOT NULL,
  `metricKey` VARCHAR(64) NOT NULL,
  `metricLabel` VARCHAR(255) NOT NULL,
  `targetValue` DECIMAL(20,6) NOT NULL,
  `goalDirection` VARCHAR(64) NOT NULL,
  `remark` TEXT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_kpi_target_month_dimension_metric` (`targetMonth`, `selectedType`, `selectedModule`, `metricKey`),
  KEY `idx_kpi_target_month_enabled` (`targetMonth`, `enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- If you are upgrading from the previous account-operations schema,
-- drop and recreate this table before re-running the ETL step.
DROP TABLE IF EXISTS `page_account_operation_daily_fact`;

CREATE TABLE `page_account_operation_daily_fact` (
  `statDay` DATE NOT NULL,
  `referenceStatDay` DATE NULL,
  `accountName` VARCHAR(255) NOT NULL,
  `typeName` VARCHAR(255) NULL,
  `moduleName` VARCHAR(255) NULL,
  `eventType` VARCHAR(64) NOT NULL,
  `stablePlanIdentifier` VARCHAR(1024) NOT NULL,
  `planId` VARCHAR(255) NULL,
  `planName` VARCHAR(512) NULL,
  `materialRowCount` BIGINT NULL,
  `newMaterialRowCount` BIGINT NULL,
  `oldMaterialRowCount` BIGINT NULL,
  `etl_source_table` VARCHAR(255) NULL,
  `etl_process_name` VARCHAR(255) NULL,
  `etl_loaded_at` DATETIME NULL,
  UNIQUE KEY `uk_account_operation_event` (`statDay`, `accountName`(191), `eventType`, `stablePlanIdentifier`(191)),
  KEY `idx_account_operation_day_account` (`statDay`, `accountName`(191)),
  KEY `idx_account_operation_account_event` (`accountName`(191), `eventType`, `statDay`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
