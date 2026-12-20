PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CEO', active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'paused', instructions TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, business_name TEXT NOT NULL, sector TEXT, city TEXT, governorate TEXT,
  facebook_url TEXT, maps_url TEXT, website_url TEXT, whatsapp TEXT, phone TEXT, email TEXT,
  source TEXT, qualification_reason TEXT, last_activity_date TEXT, status TEXT NOT NULL DEFAULT 'new',
  notes TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_business_name_city ON leads(lower(business_name), lower(coalesce(city,'')));
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY, client_name TEXT NOT NULL, project_name TEXT NOT NULL,
  service_type TEXT, status TEXT NOT NULL DEFAULT 'planning', priority TEXT NOT NULL DEFAULT 'normal',
  start_date TEXT, due_date TEXT, budget REAL, notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id), title TEXT NOT NULL,
  description TEXT, assigned_agent_id TEXT REFERENCES agents(id), status TEXT NOT NULL DEFAULT 'created',
  priority TEXT NOT NULL DEFAULT 'normal', due_date TEXT, created_by TEXT NOT NULL DEFAULT 'CEO',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, item_type TEXT NOT NULL, item_title TEXT NOT NULL, item_payload TEXT NOT NULL,
  requested_by TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', decision_note TEXT,
  decided_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'normal',
  related_type TEXT, related_id TEXT, read_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL,
  entity_id TEXT, details TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS daily_reports (
  id TEXT PRIMARY KEY, report_date TEXT NOT NULL UNIQUE, content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO agents (id,name,role,purpose,status) VALUES
('lead-generation','Lead Generation Officer','Lead Generation','اكتشاف العملاء المحتملين المؤهلين وتوثيق بياناتهم','paused'),
('sales-manager','Sales Manager','Sales','تحليل العملاء وتجهيز فرص البيع والأسئلة المخصصة','paused'),
('marketing-manager','Marketing Manager','Marketing','إعداد الرسائل والمحتوى والمواد التسويقية','paused'),
('quality-control','Quality Control Officer','Quality Control','مراجعة الجودة والدقة والالتزام بالسياسات','paused'),
('client-project-manager','Client Project Manager','Project Management','تنظيم المشروعات وتوزيع المهام ومتابعتها','paused');
