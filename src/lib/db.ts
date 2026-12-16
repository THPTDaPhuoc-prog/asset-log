import { Pool } from "pg";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

let poolInstance: Pool | null = null;
let supabaseInstance: SupabaseClient | null = null;
let initializedPromise: Promise<any> | null = null;

export function getDbPool(): Pool {
  if (poolInstance) return poolInstance;

  const connectionString = process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error("DATABASE_URL is not defined in environment variables. Please configure your Supabase connection string.");
  }

  poolInstance = new Pool({
    connectionString,
    ssl: {
      rejectUnauthorized: false,
    },
  });

  return poolInstance;
}

export function getSupabase(): SupabaseClient {
  if (supabaseInstance) return supabaseInstance;

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseKey = process.env.SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be defined in environment variables.");
  }

  supabaseInstance = createClient(supabaseUrl, supabaseKey);
  return supabaseInstance;
}

// Compatibility layer for existing queries using db.execute / db.executeMultiple
export interface QueryResult {
  rows: any[];
}

export const db = {
  async execute(sqlText: any, params: any[] = []): Promise<QueryResult> {
    const pool = getDbPool();

    let sqlString = "";
    let args: any[] = [];

    if (typeof sqlText === "string") {
      sqlString = sqlText;
      args = params;
    } else if (sqlText && typeof sqlText === "object") {
      sqlString = sqlText.sql || "";
      args = sqlText.args || params || [];
    }

    if (!sqlString) {
      throw new Error("Invalid SQL: sqlText is empty");
    }

    // Convert SQLite style ? placeholders to PostgreSQL $1, $2, etc.
    let paramIndex = 1;
    const pgSql = sqlString.replace(/\?/g, () => `$${paramIndex++}`);

    try {
      const result = await pool.query(pgSql, args);
      return { rows: result.rows };
    } catch (err: any) {
      console.error("Database execute error:", err, "SQL:", pgSql, "Args:", args);
      throw err;
    }
  },

  async executeMultiple(sqlScript: string): Promise<void> {
    const pool = getDbPool();
    try {
      await pool.query(sqlScript);
    } catch (err: any) {
      console.error("Database executeMultiple error:", err);
      throw err;
    }
  }
};

export async function getDb() {
  return db;
}

export async function ensureDbInitialized(): Promise<any> {
  if (!initializedPromise) {
    initializedPromise = initSchemaAndSeed().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  await initializedPromise;
  return db;
}

async function initSchemaAndSeed(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return; // Skip if no remote DB configured yet
  }

  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS academic_years (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS physical_rooms (
      id SERIAL PRIMARY KEY,
      room_number TEXT UNIQUE NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departments (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      default_section_title TEXT NOT NULL DEFAULT '',
      manager_label TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'DEPT_MANAGER', 'GVCN')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_departments (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, department_id)
    );

    CREATE TABLE IF NOT EXISTS classroom_assignments (
      id SERIAL PRIMARY KEY,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      physical_room_id INTEGER NOT NULL REFERENCES physical_rooms(id) ON DELETE CASCADE,
      class_name TEXT NOT NULL DEFAULT '',
      grade INTEGER,
      teacher_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      monitor_name TEXT NOT NULL DEFAULT '',
      inventory_note TEXT NOT NULL DEFAULT 'Lưu ý: Lớp lập biên bản và nộp lại cho Thầy Đỉnh tại phòng Giám thị',
      vice_principal_name TEXT NOT NULL DEFAULT 'Huỳnh Thị Thục Nghi',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(academic_year_id, physical_room_id)
    );

    CREATE TABLE IF NOT EXISTS ccdc_items (
      id SERIAL PRIMARY KEY,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
      section_title TEXT NOT NULL DEFAULT '',
      stt INTEGER NOT NULL,
      ma_ccdc TEXT NOT NULL DEFAULT '',
      ten_ccdc TEXT NOT NULL DEFAULT '',
      don_vi_tinh TEXT NOT NULL DEFAULT '',
      so_luong_so REAL NOT NULL DEFAULT 0,
      thanh_tien REAL NOT NULL DEFAULT 0,
      so_luong_thuc_te REAL NOT NULL DEFAULT 0,
      pham_chat_tot REAL,
      pham_chat_kem REAL,
      pham_chat_mat REAL,
      ghi_chu TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'APPROVED',
      modified_fields TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS classroom_items (
      id SERIAL PRIMARY KEY,
      assignment_id INTEGER NOT NULL REFERENCES classroom_assignments(id) ON DELETE CASCADE,
      stt INTEGER NOT NULL,
      ten_tai_san TEXT NOT NULL DEFAULT '',
      quy_cach TEXT NOT NULL DEFAULT '',
      don_vi_tinh TEXT NOT NULL DEFAULT '',
      so_luong TEXT NOT NULL DEFAULT '',
      tinh_trang TEXT NOT NULL DEFAULT '',
      ghi_chu TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'APPROVED',
      modified_fields TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  try {
    await db.execute("ALTER TABLE ccdc_items ADD COLUMN IF NOT EXISTS modified_fields TEXT NOT NULL DEFAULT '[]'");
  } catch { }
  try {
    await db.execute("ALTER TABLE classroom_items ADD COLUMN IF NOT EXISTS modified_fields TEXT NOT NULL DEFAULT '[]'");
  } catch { }

  const yearCount = await db.execute("SELECT COUNT(*) as cnt FROM academic_years");
  const count = Number(yearCount.rows[0]?.cnt ?? 0);
  if (count === 0) {
    const { seedInitialData } = await import("./seed");
    await seedInitialData(db as any);
  }
}
