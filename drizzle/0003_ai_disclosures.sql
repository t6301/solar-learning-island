CREATE TABLE IF NOT EXISTS ai_disclosures (
 student_id TEXT NOT NULL,
 island INTEGER NOT NULL,
 task INTEGER NOT NULL,
 choices_json TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY (student_id, island, task)
);
