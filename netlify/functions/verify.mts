import type { Config } from "@netlify/functions";
import { count, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pending, reservations } from "../../db/schema.js";
import {
  EXPECTED_AMOUNT,
  EXPECTED_CURRENCY,
  MAX_PLAYERS,
  PublicError,
  field,
  json,
  readJson,
  squareGet,
} from "../../lib/game.js";

/** Postgres unique-violation — the payment has already claimed a spot. */
function isDuplicatePayment(error: unknown) {
  const code = (error as { code?: string })?.code;
  return code === "23505" || /duplicate key|unique constraint/i.test(String((error as Error)?.message));
}

/**
 * Confirms a spot, but only after independently asking Square whether the
 * payment actually completed. The browser supplies an identifier; everything
 * that matters (status, amount, currency) comes from Square itself.
 */
export default async (req: Request) => {
  try {
    const body = await readJson(req);
    const pendingId = field(body, "pendingId", 100);
    const orderId = field(body, "orderId", 100);
    let paymentId = field(body, "paymentId", 100);

    const [signup] = await db.select().from(pending).where(eq(pending.id, pendingId));
    if (!signup) {
      throw new PublicError("Signup session was not found. Please start again.", 404);
    }

    // A generic Square link redirects back with an order id rather than a
    // payment id. Resolve the order to the payment that settled it.
    if (!paymentId && orderId) {
      const orderData = await squareGet(`/v2/orders/${encodeURIComponent(orderId)}`);
      const tenders = orderData.order?.tenders || [];
      paymentId = tenders[0]?.payment_id || tenders[0]?.id || "";
    }
    if (!paymentId) {
      throw new PublicError(
        "Square did not return a payment ID. Check the Payment Link redirect configuration.",
        400,
      );
    }

    const paymentData = await squareGet(`/v2/payments/${encodeURIComponent(paymentId)}`);
    const payment = paymentData.payment;

    if (!payment || payment.status !== "COMPLETED") {
      throw new PublicError("Payment has not been completed. No spot was reserved.", 402);
    }
    if (
      payment.amount_money?.amount !== EXPECTED_AMOUNT ||
      payment.amount_money?.currency !== EXPECTED_CURRENCY
    ) {
      throw new PublicError("The verified payment was not the required $10.00 USD.", 400);
    }

    const [{ value: confirmed }] = await db.select({ value: count() }).from(reservations);
    if (confirmed >= MAX_PLAYERS) {
      throw new PublicError(
        "Payment was received, but the game is already full. Please contact Victory Zone for a refund or assistance.",
        409,
      );
    }

    await db.insert(reservations).values({
      name: signup.name,
      phone: signup.phone,
      squarePaymentId: payment.id,
      squareOrderId: payment.order_id || orderId || null,
      amount: payment.amount_money.amount,
    });
    await db.delete(pending).where(eq(pending.id, pendingId));

    return json({ ok: true });
  } catch (error) {
    if (isDuplicatePayment(error)) {
      return json(
        { error: "That Square payment has already been used to reserve a spot." },
        409,
      );
    }
    if (error instanceof PublicError) {
      return json({ error: error.message }, error.status);
    }
    console.error("verify failed", error);
    return json({ error: "Unable to verify payment. Please contact Victory Zone." }, 500);
  }
};

export const config: Config = {
  path: "/api/verify",
  method: "POST",
};
