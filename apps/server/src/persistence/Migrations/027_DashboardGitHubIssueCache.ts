import * as Effect from "effect/Effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  yield* sql`
    CREATE TABLE IF NOT EXISTS github_issue_cache (
      project_id TEXT NOT NULL,
      repository_name_with_owner TEXT NOT NULL,
      issue_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      state TEXT NOT NULL,
      status TEXT NOT NULL,
      url TEXT NOT NULL,
      author_login TEXT,
      assignee_logins_json TEXT NOT NULL,
      labels_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      cached_at TEXT NOT NULL,
      PRIMARY KEY (project_id, repository_name_with_owner, issue_number)
    )
  `;

  yield* sql`
    CREATE INDEX IF NOT EXISTS idx_github_issue_cache_project
    ON github_issue_cache(project_id)
  `;
});
