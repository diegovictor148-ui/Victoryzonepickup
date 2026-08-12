import type { Config } from "@netlify/functions";
import { asc } from "drizzle-orm";
import { db } from "../../db/index.js";
import { reservations } from "../../db/schema.js";
import { MAX_PLAYERS, MIN_PLAYERS, json } from "../lib/square.js";

export default async (req: Request) => {
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const players = await db
    .select({ name: reservations.name, created_at: reservations.createdAt })
    .from(reservations)
    .orderBy(asc(reservations.id));

  return json({
    confirmedCount: players.length,
    maxPlayers: MAX_PLAYERS,
    minPlayers: MIN_PLAYERS,
    players,
  });
};

export const config: Config = {
  path: "/api/game",
};
