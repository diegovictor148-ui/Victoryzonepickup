import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";

// A signup that has been started but not yet paid for. Creating a row here
// reserves nothing — only a Square-verified payment creates a reservation.
export const pending = pgTable("pending", {
  id: text().primaryKey(),
  name: text().notNull(),
  phone: text().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// A confirmed spot. One row per completed Square payment; the unique constraint
// on the payment id is what stops a single payment being replayed for two spots.
export const reservations = pgTable("reservations", {
  id: serial().primaryKey(),
  name: text().notNull(),
  phone: text().notNull(),
  squarePaymentId: text("square_payment_id").notNull().unique(),
  squareOrderId: text("square_order_id"),
  amount: integer().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
