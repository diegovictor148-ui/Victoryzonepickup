import type { Config } from "@netlify/functions";
import { count } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import { MAX_PLAYERS, json } from "../lib/square.js";

export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || "").trim().slice(0, 70);
  const phone = String(body?.phone || "").trim().slice(0, 25);
  if (!name || !phone) return json({ error: "Name and phone are required." }, 400);

  const [{ value: confirmed }] = await db.select({ value: count() }).from(reservations);
  if (confirmed >= MAX_PLAYERS) return json({ error: "This pickup game is full." }, 409);

  const id = randomUUID();
  await db.insert(pending).values({ id, name, phone });
  return json({ pendingId: id });
};

export const config: Config = {
  path: "/api/pending",
};
