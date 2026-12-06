CREATE TABLE worksheet_completions (student_id TEXT NOT NULL, island INTEGER NOT NULL CHECK (island BETWEEN 0 AND 5), completed_at INTEGER NOT NULL, PRIMARY KEY (student_id, island));
