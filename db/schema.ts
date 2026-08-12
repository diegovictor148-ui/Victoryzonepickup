import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

// Signup sessions started before payment. A row here holds no spot.
export const pending = pgTable("pending", {
  id: text().primaryKey(),
  name: text().notNull(),
  phone: text().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Confirmed players. A row is only written after Square reports a COMPLETED $10 payment.
export const reservations = pgTable("reservations", {
  id: serial().primaryKey(),
  name: text().notNull(),
  phone: text().notNull(),
  squarePaymentId: text("square_payment_id").notNull().unique(),
  squareOrderId: text("square_order_id"),
  amount: integer().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
