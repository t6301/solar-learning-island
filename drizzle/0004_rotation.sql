CREATE TABLE rotation_clock (id INTEGER PRIMARY KEY CHECK (id = 1), state_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
INSERT INTO rotation_clock (id, state_json, revision) VALUES (1, '{"status":"ready","round":0,"phase":"work","remainingMs":300000,"deadline":null,"revision":0}', 0);
--> statement-breakpoint
CREATE TABLE rotation_drafts (student_id TEXT PRIMARY KEY NOT NULL, lab_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE rotation_completions (student_id TEXT NOT NULL, island INTEGER NOT NULL CHECK (island BETWEEN 0 AND 5), completed_at INTEGER NOT NULL, PRIMARY KEY (student_id, island));
