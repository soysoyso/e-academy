CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('상담','레벨테스트','설명회')),
  name TEXT NOT NULL, phone TEXT NOT NULL, grade TEXT NOT NULL,
  slot_id TEXT REFERENCES slots(id), note TEXT NOT NULL DEFAULT '',
  marketing INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT '신규',
  assignee TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_applications_created ON applications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_slot ON applications(slot_id, status);
CREATE TABLE IF NOT EXISTS slots (
  id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('레벨테스트','설명회')),
  starts_at TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 100),
  visible INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS content (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL,
  draft TEXT NOT NULL DEFAULT '', published_title TEXT, published TEXT,
  status TEXT NOT NULL DEFAULT '초안' CHECK(status IN ('초안','게시중','비공개')),
  starts_at TEXT, ends_at TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL,
  target TEXT NOT NULL, before_json TEXT, after_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notification_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, application_id TEXT NOT NULL REFERENCES applications(id),
  status TEXT NOT NULL DEFAULT '대기', attempts INTEGER NOT NULL DEFAULT 0,
  error TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS change_requests (
  id TEXT PRIMARY KEY, application_id TEXT NOT NULL REFERENCES applications(id),
  kind TEXT NOT NULL CHECK(kind IN ('변경','취소')),
  status TEXT NOT NULL DEFAULT '대기' CHECK(status IN ('대기','승인','반려')),
  target_slot_id TEXT, reason TEXT NOT NULL DEFAULT '', actor TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), processed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_change_requests_pending ON change_requests(status,created_at DESC);
CREATE TABLE IF NOT EXISTS admin_login_attempts (
  identifier TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','intake','editor')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO content(id,kind,title,draft,published_title,published,status,published_at)
VALUES('notice-admission','info','PANGRAMON 입학 절차 안내',
 '상담부터 반 배정까지의 순서를 살펴보세요.','PANGRAMON 입학 절차 안내',
 '상담부터 반 배정까지의 순서를 살펴보세요.',
 '게시중',datetime('now'));
