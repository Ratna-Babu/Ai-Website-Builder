/** A friendly message when the database is missing a migration (undefined column / table). */
export function migrationHint(error: { code?: string; message?: string } | null | undefined): string | null {
  if (!error) return null;
  if (error.code === "42703" || error.code === "42P01" || /column .* does not exist/i.test(error.message ?? "")) {
    return "Your database is missing the latest migration. Run supabase/migrations/0002_features.sql in the Supabase SQL editor.";
  }
  return null;
}
