import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The integration suites share one Postgres database and run migrations in
    // beforeAll; running files in parallel races those DDL statements.
    fileParallelism: false,
  },
});
