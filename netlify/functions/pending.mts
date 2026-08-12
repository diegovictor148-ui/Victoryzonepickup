import type { Config } from "@netlify/functions";
import { count } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import { MAX_PLAYERS, PublicError, field, json, readJson } from "../../lib/game.js";

/**
 * Starts a signup. This deliberately does NOT hold a spot — it only records who
 * is attempting to pay, so /api/verify can attach a verified Square payment to
 * a name once Square confirms it.
 */
export default async (req: Request) => {
  try {
    const body = await readJson(req);
    const name = field(body, "name", 70);
    const phone = field(body, "phone", 25);

    if (!name || !phone) {
      throw new PublicError("Name and phone are required.", 400);
    }

    const [{ value: confirmed }] = await db
      .select({ value: count() })
      .from(reservations);
    if (confirmed >= MAX_PLAYERS) {
      throw new PublicError("This pickup game is full.", 409);
    }

    const id = crypto.randomUUID();
    await db.insert(pending).values({ id, name, phone });

    return json({ pendingId: id });
  } catch (error) {
    if (error instanceof PublicError) {
      return json({ error: error.message }, error.status);
    }
    console.error("pending failed", error);
    return json({ error: "Unable to start signup. Please try again." }, 500);
  }
};

export const config: Config = {
  path: "/api/pending",
  method: "POST",
};
