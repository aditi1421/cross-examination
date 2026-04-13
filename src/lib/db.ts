import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "crossexam.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initDb(db);
  }
  return db;
}

function initDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS matters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      case_summary TEXT,
      parties_json TEXT,
      claims_json TEXT,
      key_dates_json TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      matter_id TEXT NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      doc_type TEXT,
      extracted_text TEXT,
      page_count INTEGER,
      file_path TEXT,
      processed INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS witnesses (
      id TEXT PRIMARY KEY,
      matter_id TEXT NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      designation TEXT,
      side TEXT NOT NULL,
      witness_code TEXT,
      profile_summary TEXT,
      vulnerabilities_json TEXT,
      affidavit_doc_id TEXT REFERENCES documents(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      witness_id TEXT NOT NULL REFERENCES witnesses(id) ON DELETE CASCADE,
      matter_id TEXT NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      paragraph_ref TEXT,
      question_text TEXT NOT NULL,
      predicted_answer TEXT,
      follow_ups_json TEXT,
      danger_flag INTEGER DEFAULT 0,
      danger_reason TEXT,
      category TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS simulations (
      id TEXT PRIMARY KEY,
      witness_id TEXT NOT NULL REFERENCES witnesses(id) ON DELETE CASCADE,
      matter_id TEXT NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
      messages_json TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
}
