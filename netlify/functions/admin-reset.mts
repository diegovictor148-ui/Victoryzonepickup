import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import { json } from "../../lib/game.js";

/** Clears confirmed and pending players so the next week's game starts empty. */
export default async (req: Request) => {
  const adminKey = Netlify.env.get("ADMIN_KEY");
  if (!adminKey || req.headers.get("x-admin-key") !== adminKey) {
    return json({ error: "Unauthorized" }, 401);
  }

  try {
    await db.delete(reservations);
    await db.delete(pending);
    return json({ ok: true });
  } catch (error) {
    console.error("reset failed", error);
    return json({ error: "Unable to reset the game." }, 500);
  }
};

export const config: Config = {
  path: "/api/admin/reset",
  method: "POST",
};
