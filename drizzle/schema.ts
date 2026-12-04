import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Configuração da ligação ao C2S. Linha única (`id = 1`).
 * O token fica cifrado com AES-256-GCM e nunca é devolvido pela API da app.
 */
export const c2sSettings = mysqlTable("c2s_settings", {
  id: int("id").primaryKey(),
  tokenCipher: text("tokenCipher"),
  companyName: varchar("companyName", { length: 255 }),
  companyId: varchar("companyId", { length: 128 }),
  subCompanies: text("subCompanies"),
  validatedAt: timestamp("validatedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type C2sSettings = typeof c2sSettings.$inferSelect;

/**
 * Rascunhos, simulações e envios de feedback de visita.
 * `state` distingue o que ficou no servidor do que chegou ao CRM.
 */
export const feedbackEntries = mysqlTable("feedback_entries", {
  id: int("id").autoincrement().primaryKey(),
  leadId: varchar("leadId", { length: 160 }).notNull(),
  leadName: varchar("leadName", { length: 255 }),
  propRef: varchar("propRef", { length: 64 }),
  strategy: mysqlEnum("strategy", ["create_message", "create_activity", "clipboard"])
    .notNull()
    .default("clipboard"),
  interest: varchar("interest", { length: 16 }),
  score: int("score"),
  summary: text("summary").notNull(),
  payload: text("payload"),
  state: mysqlEnum("state", ["draft", "simulated", "copied", "sent", "failed"])
    .notNull()
    .default("draft"),
  result: text("result"),
  source: varchar("source", { length: 16 }).notNull().default("c2s"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type FeedbackEntry = typeof feedbackEntries.$inferSelect;
export type InsertFeedbackEntry = typeof feedbackEntries.$inferInsert;
