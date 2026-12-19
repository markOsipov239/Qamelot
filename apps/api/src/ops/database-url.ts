export function publicDatabaseUrl(databaseUrl: string): string {
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.password) {
      parsed.password = "***";
    }
    return parsed.toString();
  } catch {
    return databaseUrl.replace(/:\/\/([^:/?#]+):([^@]+)@/, "://$1:***@");
  }
}
