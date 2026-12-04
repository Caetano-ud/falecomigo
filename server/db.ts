import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  c2sSettings,
  feedbackEntries,
  InsertFeedbackEntry,
  InsertUser,
  users,
  type C2sSettings,
  type FeedbackEntry,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch {
      console.warn("[Database] Failed to connect");
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user");
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

const SETTINGS_ROW_ID = 1;

export async function getC2sSettings(): Promise<C2sSettings | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(c2sSettings)
    .where(eq(c2sSettings.id, SETTINGS_ROW_ID))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveC2sSettings(values: {
  tokenCipher?: string | null;
  companyName?: string | null;
  companyId?: string | null;
  subCompanies?: string | null;
  validatedAt?: Date | null;
}): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Base de dados indisponível");

  await db
    .insert(c2sSettings)
    .values({
      id: SETTINGS_ROW_ID,
      tokenCipher: values.tokenCipher ?? null,
      companyName: values.companyName ?? null,
      companyId: values.companyId ?? null,
      subCompanies: values.subCompanies ?? null,
      validatedAt: values.validatedAt ?? null,
    })
    .onDuplicateKeyUpdate({ set: { ...values } });
}

export async function insertFeedbackEntry(entry: InsertFeedbackEntry): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Base de dados indisponível");
  const result = await db.insert(feedbackEntries).values(entry);
  return Number(result[0]?.insertId ?? 0);
}

export async function updateFeedbackEntry(
  id: number,
  values: Partial<Pick<FeedbackEntry, "state" | "result" | "payload" | "summary">>,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Base de dados indisponível");
  await db.update(feedbackEntries).set(values).where(eq(feedbackEntries.id, id));
}

export async function listFeedbackEntries(limit = 50): Promise<FeedbackEntry[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(feedbackEntries).orderBy(desc(feedbackEntries.createdAt)).limit(limit);
}

export async function getFeedbackEntry(id: number): Promise<FeedbackEntry | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(feedbackEntries).where(eq(feedbackEntries.id, id)).limit(1);
  return rows[0] ?? null;
}
