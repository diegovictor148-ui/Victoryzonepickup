export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 8;
export const EXPECTED_AMOUNT = 1000; // $10.00 in cents

const SQUARE_VERSION = process.env.SQUARE_VERSION || "2026-07-15";

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function squareGet(endpoint: string) {
  const token = process.env.SQUARE_ACCESS_TOKEN || "";
  if (!token) throw new Error("Square access token is not configured on the server.");
  const r = await fetch(`https://connect.squareup.com${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Square-Version": SQUARE_VERSION,
      "Content-Type": "application/json",
    },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.errors?.[0]?.detail || "Square API request failed.");
  return data;
}
