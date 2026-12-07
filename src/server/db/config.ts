export type Dialect = "sqlite" | "mysql" | "postgres";

export interface DatabaseConfig {
  dialect: Dialect;
  url: string;
  authToken?: string;
}

export function resolveDatabaseConfig(): DatabaseConfig {
  const url =
    process.env.DATABASE_URL ??
    process.env.MYSQL_URL ??
    process.env.POSTGRES_URL ??
    "file:.data/local.db";

  if (url.startsWith("mysql://")) {
    return { dialect: "mysql", url };
  }
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    return { dialect: "postgres", url };
  }
  return {
    dialect: "sqlite",
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  };
}
