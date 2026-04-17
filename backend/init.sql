CREATE DATABASE IF NOT EXISTS dashboard_db
DEFAULT CHARACTER SET utf8mb4
DEFAULT COLLATE utf8mb4_unicode_ci;

USE dashboard_db;

-- This file is intentionally minimal for the current 9-step ETL pipeline.
-- ODS source-table initialization: backend/ods_init.sql
-- Formal result-table DDL reference: backend/ddl_recommendations.sql
-- Do not recreate the deprecated daily_metrics demo table here.
