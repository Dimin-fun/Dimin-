// Generation is offline. No database URL is passed to Drizzle Kit.
const config = {
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  strict: true,
};
export default config;
