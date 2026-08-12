// Shared game rules and Square helpers used by the API functions.

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 8;
export const EXPECTED_AMOUNT = 1000; // $10.00 in cents
export const EXPECTED_CURRENCY = "USD";

/** A failure we are happy to show the player verbatim. */
export class PublicError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

/** Reads and trims a string field from an untrusted JSON body. */
export function field(body: unknown, key: string, maxLength: number) {
  const value = (body as Record<string, unknown> | null)?.[key];
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/** Parses a JSON request body without throwing on malformed input. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new PublicError("The request body was not valid JSON.", 400);
  }
}

/**
 * Calls the Square Connect API. Square is the only source of truth for whether
 * a payment happened — never trust the browser's word for it.
 */
export async function squareGet(endpoint: string) {
  const token = Netlify.env.get("SQUARE_ACCESS_TOKEN");
  if (!token) {
    throw new PublicError(
      "Payment verification is not configured yet. Please contact Victory Zone.",
      503,
    );
  }

  const res = await fetch(`https://connect.squareup.com${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Square-Version": Netlify.env.get("SQUARE_VERSION") || "2026-07-15",
      "Content-Type": "application/json",
    },
  });

  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new PublicError("Square returned an unreadable response.", 502);
  }

  if (!res.ok) {
    throw new PublicError(
      data?.errors?.[0]?.detail || "Square could not confirm this payment.",
      502,
    );
  }
  return data;
}
