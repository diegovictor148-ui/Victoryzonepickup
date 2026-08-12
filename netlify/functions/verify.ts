import type { Config } from "@netlify/functions";
import { count, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import { EXPECTED_AMOUNT, MAX_PLAYERS, json, squareGet } from "../lib/square.js";

export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const pendingId = String(body?.pendingId || "");
    let paymentId = String(body?.paymentId || "");
    const orderId = String(body?.orderId || "");

    const [session] = await db.select().from(pending).where(eq(pending.id, pendingId));
    if (!session) return json({ error: "Signup session was not found. Please start again." }, 404);

    // A generic Square link must redirect back with an order/payment identifier.
    // If only orderId is present, retrieve the order and use its tender/payment id where available.
    if (!paymentId && orderId) {
      const od = await squareGet(`/v2/orders/${encodeURIComponent(orderId)}`);
      const tenders = od.order?.tenders || [];
      paymentId = tenders[0]?.payment_id || tenders[0]?.id || "";
    }
    if (!paymentId)
      return json(
        { error: "Square did not return a payment ID. Check the Payment Link redirect configuration." },
        400
      );

    const pd = await squareGet(`/v2/payments/${encodeURIComponent(paymentId)}`);
    const p = pd.payment;
    if (!p || p.status !== "COMPLETED")
      return json({ error: "Payment has not been completed. No spot was reserved." }, 402);
    if ((p.amount_money?.amount || 0) !== EXPECTED_AMOUNT || p.amount_money?.currency !== "USD")
      return json({ error: "The verified payment was not the required $10.00 USD." }, 400);

    const full = await db.transaction(async (tx) => {
      const [{ value: confirmed }] = await tx.select({ value: count() }).from(reservations);
      if (confirmed >= MAX_PLAYERS) return true;
      await tx.insert(reservations).values({
        name: session.name,
        phone: session.phone,
        squarePaymentId: p.id,
        squareOrderId: p.order_id || orderId || null,
        amount: p.amount_money.amount,
      });
      await tx.delete(pending).where(eq(pending.id, pendingId));
      return false;
    });

    if (full)
      return json(
        {
          error:
            "Payment was received, but the game is already full. Please contact Victory Zone for a refund or assistance.",
        },
        409
      );

    return json({ ok: true });
  } catch (e: any) {
    // Postgres unique_violation: the same Square payment cannot reserve two spots.
    if (e?.code === "23505" || String(e?.message).includes("duplicate key"))
      return json({ error: "That Square payment has already been used to reserve a spot." }, 409);
    console.error(e);
    return json({ error: e?.message || "Unable to verify payment." }, 500);
  }
};

export const config: Config = {
  path: "/api/verify",
};
