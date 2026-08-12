import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import { json } from "../lib/square.js";

// Clears confirmed and pending players so the next weekly game starts empty.
export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey || req.headers.get("x-admin-key") !== adminKey)
    return json({ error: "Unauthorized" }, 401);

  await db.delete(reservations);
  await db.delete(pending);
  return json({ ok: true });
};

export const config: Config = {
  path: "/api/admin/reset",
};
