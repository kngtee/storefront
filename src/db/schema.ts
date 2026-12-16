import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Better Auth tables (field names must match Better Auth's model)     */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Shops (tenants), roles and workers                                  */
/* ------------------------------------------------------------------ */

export const shops = pgTable("shops", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  address: text("address"),
  landmark: text("landmark"),
  phone: text("phone"),
  whatsapp: text("whatsapp"),
  awning: text("awning").notNull().default("teal"),
  opensAt: text("opens_at").notNull().default("08:00"),
  closesAt: text("closes_at").notNull().default("20:00"),
  closedDays: jsonb("closed_days").$type<number[]>().notNull().default(sql`'[]'::jsonb`),
  deliveryAreas: text("delivery_areas"),
  deliveryFeeKobo: integer("delivery_fee_kobo").notNull().default(0),
  pickupNote: text("pickup_note"),
  paymentNote: text("payment_note"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const roles = pgTable(
  "roles",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isOwner: boolean("is_owner").notNull().default(false),
    permissions: jsonb("permissions").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("roles_shop_name").on(t.shopId, t.name)],
);

export const memberStatus = pgEnum("member_status", ["invited", "active", "removed"]);

export const members = pgTable(
  "members",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id),
    displayName: text("display_name").notNull(),
    phone: text("phone"),
    status: memberStatus("status").notNull().default("invited"),
    inviteToken: text("invite_token").unique(),
    invitedEmail: text("invited_email"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("members_shop").on(t.shopId),
    uniqueIndex("members_shop_user").on(t.shopId, t.userId),
  ],
);

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export const aisles = pgTable(
  "aisles",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [uniqueIndex("aisles_shop_name").on(t.shopId, t.name)],
);

export const productStatus = pgEnum("product_status", ["draft", "pending", "approved", "rejected"]);

export const products = pgTable(
  "products",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    aisleId: text("aisle_id").references(() => aisles.id, { onDelete: "set null" }),
    supplierId: text("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    priceKobo: integer("price_kobo").notNull(),
    costKobo: integer("cost_kobo"),
    stock: integer("stock").notNull().default(0),
    reorderAt: integer("reorder_at").notNull().default(0),
    imagePath: text("image_path"),
    inWindow: boolean("in_window").notNull().default(false),
    status: productStatus("status").notNull().default("pending"),
    reviewNote: text("review_note"),
    createdBy: text("created_by").references(() => members.id, { onDelete: "set null" }),
    approvedBy: text("approved_by").references(() => members.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("products_shop_slug").on(t.shopId, t.slug),
    index("products_shop_status").on(t.shopId, t.status),
  ],
);

export const stockReason = pgEnum("stock_reason", [
  "received",
  "sold",
  "returned",
  "damaged",
  "counted",
]);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    change: integer("change").notNull(),
    stockAfter: integer("stock_after").notNull(),
    reason: stockReason("reason").notNull(),
    note: text("note"),
    orderId: text("order_id"),
    supplierId: text("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    memberId: text("member_id").references(() => members.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("stock_shop_product").on(t.shopId, t.productId)],
);

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export const customers = pgTable(
  "customers",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    area: text("area"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("customers_shop").on(t.shopId), uniqueIndex("customers_shop_phone").on(t.shopId, t.phone)],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    contactName: text("contact_name"),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("suppliers_shop").on(t.shopId)],
);

/* ------------------------------------------------------------------ */
/* Discounts                                                           */
/* ------------------------------------------------------------------ */

export const discountKind = pgEnum("discount_kind", ["percent", "amount"]);

export const discounts = pgTable(
  "discounts",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: discountKind("kind").notNull(),
    /** percent: 1–90. amount: kobo off. */
    value: integer("value").notNull(),
    /** null = applies on its own to the product; set = customer types the code at checkout */
    code: text("code"),
    /** null = whole basket */
    productId: text("product_id").references(() => products.id, { onDelete: "cascade" }),
    minSpendKobo: integer("min_spend_kobo").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("discounts_shop").on(t.shopId), uniqueIndex("discounts_shop_code").on(t.shopId, t.code)],
);

/* ------------------------------------------------------------------ */
/* Sales, deliveries and money                                         */
/* ------------------------------------------------------------------ */

export const orderStatus = pgEnum("order_status", [
  "placed",
  "paid",
  "packed",
  "out_for_delivery",
  "completed",
  "cancelled",
]);
export const orderChannel = pgEnum("order_channel", ["shop", "online"]);
export const fulfilment = pgEnum("fulfilment", ["pickup", "delivery", "in_shop"]);

export const orders = pgTable(
  "orders",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    customerId: text("customer_id").references(() => customers.id, { onDelete: "set null" }),
    channel: orderChannel("channel").notNull(),
    fulfilment: fulfilment("fulfilment").notNull(),
    status: orderStatus("status").notNull().default("placed"),
    subtotalKobo: integer("subtotal_kobo").notNull(),
    discountKobo: integer("discount_kobo").notNull().default(0),
    deliveryFeeKobo: integer("delivery_fee_kobo").notNull().default(0),
    totalKobo: integer("total_kobo").notNull(),
    discountId: text("discount_id").references(() => discounts.id, { onDelete: "set null" }),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => members.id, { onDelete: "set null" }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("orders_shop_number").on(t.shopId, t.number), index("orders_shop_created").on(t.shopId, t.createdAt)],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  unitPriceKobo: integer("unit_price_kobo").notNull(),
  quantity: integer("quantity").notNull(),
  lineDiscountKobo: integer("line_discount_kobo").notNull().default(0),
  lineTotalKobo: integer("line_total_kobo").notNull(),
});

export const deliveryStatus = pgEnum("delivery_status", [
  "waiting",
  "assigned",
  "on_the_way",
  "delivered",
  "failed",
]);

export const deliveries = pgTable(
  "deliveries",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    address: text("address").notNull(),
    area: text("area"),
    riderId: text("rider_id").references(() => members.id, { onDelete: "set null" }),
    status: deliveryStatus("status").notNull().default("waiting"),
    note: text("note"),
    leftAt: timestamp("left_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("deliveries_shop_status").on(t.shopId, t.status)],
);

export const entryKind = pgEnum("entry_kind", ["in", "out"]);

/** The money book: every naira in or out. Sales write here automatically when paid. */
export const ledger = pgTable(
  "ledger",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    kind: entryKind("kind").notNull(),
    category: text("category").notNull(),
    amountKobo: integer("amount_kobo").notNull(),
    note: text("note"),
    orderId: text("order_id").references(() => orders.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    /** For money owed to a supplier: when it is due. null = already paid. */
    dueOn: timestamp("due_on", { withTimezone: true }),
    paid: boolean("paid").notNull().default(true),
    memberId: text("member_id").references(() => members.id, { onDelete: "set null" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("ledger_shop_date").on(t.shopId, t.occurredAt)],
);

/** One row each time a shared product link is opened. */
export const linkVisits = pgTable(
  "link_visits",
  {
    id: id(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    source: text("source").notNull().default("direct"),
    createdAt: createdAt(),
  },
  (t) => [index("visits_product_date").on(t.productId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const productsRelations = relations(products, ({ one }) => ({
  aisle: one(aisles, { fields: [products.aisleId], references: [aisles.id] }),
  shop: one(shops, { fields: [products.shopId], references: [shops.id] }),
}));

export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  delivery: one(deliveries, { fields: [orders.id], references: [deliveries.orderId] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const deliveriesRelations = relations(deliveries, ({ one }) => ({
  order: one(orders, { fields: [deliveries.orderId], references: [orders.id] }),
}));
