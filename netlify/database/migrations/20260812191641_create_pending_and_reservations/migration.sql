CREATE TABLE "pending" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"square_payment_id" text NOT NULL UNIQUE,
	"square_order_id" text,
	"amount" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
