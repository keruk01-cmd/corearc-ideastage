CREATE TABLE ai_budget (id INTEGER PRIMARY KEY CHECK(id=1), used INTEGER NOT NULL DEFAULT 0, busy_until INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE ai_requests (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, model TEXT, input_tokens INTEGER, output_tokens INTEGER);
