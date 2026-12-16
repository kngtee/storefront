/**
 * Fills a fresh database with a sample shop, Kemi's Corner, so you can click
 * around every screen. Run with: npm run db:seed
 * Sign in afterwards as kemi@example.com / storefront-demo
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { aisles, discounts, ledger, members, products, roles, shops, stockMovements, suppliers, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { PERMISSION_KEYS, STARTER_ROLES } from "@/lib/permissions";
import { placeOrder } from "@/server/orders";

const naira = (n: number) => n * 100;
const days = (n: number) => new Date(Date.now() + n * 864e5);

async function person(name: string, email: string) {
  const [existing] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (existing) return existing;
  const res = await auth.api.signUpEmail({ body: { name, email, password: "storefront-demo" } });
  return res.user;
}

async function main() {
  const [already] = await db.select().from(shops).where(eq(shops.slug, "kemis-corner")).limit(1);
  if (already) {
    console.log("Kemi's Corner is already there. Drop the database to seed again.");
    return;
  }

  const kemi = await person("Kemi Adebayo", "kemi@example.com");
  const tunde = await person("Tunde Okoro", "tunde@example.com");
  const blessing = await person("Blessing Eze", "blessing@example.com");
  const musa = await person("Musa Ibrahim", "musa@example.com");

  const [shop] = await db
    .insert(shops)
    .values({
      slug: "kemis-corner",
      name: "Kemi’s Corner",
      tagline: "Provisions, toiletries and phone accessories in Yaba, Lagos",
      address: "No. 14 Herbert Macaulay Way",
      landmark: "Opposite the filling station",
      phone: "08030000000",
      whatsapp: "2348030000000",
      awning: "teal",
      opensAt: "08:00",
      closesAt: "20:00",
      closedDays: [0],
      deliveryAreas: "Yaba and Surulere",
      deliveryFeeKobo: naira(1500),
      pickupNote: "Free, from 8:00 am to 8:00 pm",
      paymentNote: "Pay by bank transfer, or cash when it arrives.",
    })
    .returning();

  const [owner] = await db.insert(roles).values({ shopId: shop.id, name: "Owner", isOwner: true, permissions: PERMISSION_KEYS }).returning();
  const starter = await db.insert(roles).values(STARTER_ROLES.map((r) => ({ shopId: shop.id, name: r.name, permissions: r.permissions }))).returning();
  const role = (n: string) => starter.find((r) => r.name === n)!.id;
  const [mKemi, mTunde, , mMusa] = await db
    .insert(members)
    .values([
      { shopId: shop.id, userId: kemi.id, roleId: owner.id, displayName: "Kemi Adebayo", status: "active" as const },
      { shopId: shop.id, userId: tunde.id, roleId: role("Stock keeper"), displayName: "Tunde Okoro", status: "active" as const },
      { shopId: shop.id, userId: blessing.id, roleId: role("Cashier"), displayName: "Blessing Eze", status: "active" as const },
      { shopId: shop.id, userId: musa.id, roleId: role("Rider"), displayName: "Musa Ibrahim", status: "active" as const },
    ])
    .returning();

  const [adeyemi, mile12, bayo] = await db
    .insert(suppliers)
    .values([
      { shopId: shop.id, name: "Adeyemi Wholesale", contactName: "Mr Adeyemi", phone: "08050000000", address: "Oyingbo market" },
      { shopId: shop.id, name: "Mile 12 Oils", contactName: "Iya Bisi", phone: "08060000000", address: "Mile 12 market" },
      { shopId: shop.id, name: "Bayo Gadgets", contactName: "Bayo", phone: "08070000000", address: "Computer Village, Ikeja" },
    ])
    .returning();

  const aisleRows = await db
    .insert(aisles)
    .values(["Provisions", "Toiletries", "Phone and charging", "Household"].map((name, position) => ({ shopId: shop.id, name, position })))
    .returning();
  const aisle = (n: string) => aisleRows.find((a) => a.name === n)!.id;

  const catalogue: [string, string, number, number, number, string, string, boolean?, ("approved" | "pending")?][] = [
    ["Parboiled rice, 5kg", "Provisions", 9800, 8400, 14, "parboiled-rice-5kg", adeyemi.id, true],
    ["Groundnut oil, 1 litre", "Provisions", 3200, 2600, 5, "groundnut-oil-1-litre", mile12.id],
    ["Evaporated milk, 12 tins", "Provisions", 8400, 7100, 9, "evaporated-milk-12-tins", adeyemi.id],
    ["Tomato paste, 6 tins", "Provisions", 3500, 2700, 18, "tomato-paste-6-tins", adeyemi.id, true],
    ["Spaghetti, 500g", "Provisions", 1250, 980, 48, "spaghetti-500g", adeyemi.id, false, "pending"],
    ["Honey beans, 2kg", "Provisions", 5600, 4700, 20, "honey-beans-2kg", adeyemi.id, false, "pending"],
    ["Bathing soap, pack of 4", "Toiletries", 2600, 2050, 22, "bathing-soap-4", adeyemi.id],
    ["Toothpaste, 140g", "Toiletries", 1450, 1100, 3, "toothpaste-140g", adeyemi.id],
    ["Detergent, 900g", "Toiletries", 2900, 2300, 16, "detergent-900g", adeyemi.id],
    ["Toilet roll, 4 pack", "Toiletries", 2100, 1650, 36, "toilet-roll-4", adeyemi.id, false, "pending"],
    ["USB-C cable, 1 metre", "Phone and charging", 2200, 1300, 6, "usb-c-cable-1m", bayo.id],
    ["Wall charger, 20W", "Phone and charging", 6800, 4900, 10, "wall-charger-20w", bayo.id],
    ["Power bank, 10,000 mAh", "Phone and charging", 14500, 11000, 7, "power-bank-10000", bayo.id, true],
    ["Wired earphones", "Phone and charging", 3000, 1800, 12, "wired-earphones", bayo.id],
    ["Body lotion, 400ml", "Toiletries", 4300, 3400, 12, "body-lotion-400ml", adeyemi.id, false, "pending"],
  ];
  const made = await db
    .insert(products)
    .values(
      catalogue.map(([name, a, price, cost, stock, slug, supplierId, inWindow, status]) => ({
        shopId: shop.id,
        aisleId: aisle(a),
        supplierId,
        slug,
        name,
        priceKobo: naira(price),
        costKobo: naira(cost),
        stock,
        reorderAt: 8,
        inWindow: Boolean(inWindow),
        status: status ?? "approved",
        createdBy: status === "pending" ? mTunde.id : mKemi.id,
        approvedBy: status === "pending" ? null : mKemi.id,
        approvedAt: status === "pending" ? null : days(-20),
      })),
    )
    .returning();
  await db.insert(stockMovements).values(
    made.map((p) => ({ shopId: shop.id, productId: p.id, change: p.stock, stockAfter: p.stock, reason: "counted" as const, note: "Opening stock", memberId: mKemi.id })),
  );
  const bySlug = (s: string) => made.find((p) => p.slug === s)!;

  await db.insert(discounts).values({
    shopId: shop.id,
    name: "Tomato paste week",
    kind: "amount",
    value: naira(550),
    productId: bySlug("tomato-paste-6-tins").id,
    startsAt: days(-2),
    endsAt: days(6),
  });
  await db.insert(discounts).values({ shopId: shop.id, name: "Christmas basket", kind: "percent", value: 5, code: "XMAS5", minSpendKobo: naira(20000), endsAt: days(14) });

  await db.insert(ledger).values([
    { shopId: shop.id, kind: "out" as const, category: "Rent", amountKobo: naira(150000), occurredAt: days(-12), memberId: mKemi.id },
    { shopId: shop.id, kind: "out" as const, category: "Electricity and generator", amountKobo: naira(38000), occurredAt: days(-6), memberId: mKemi.id },
    { shopId: shop.id, kind: "out" as const, category: "Stock bought", amountKobo: naira(412000), supplierId: adeyemi.id, occurredAt: days(-10), memberId: mKemi.id },
    { shopId: shop.id, kind: "out" as const, category: "Stock bought", amountKobo: naira(240000), supplierId: adeyemi.id, paid: false, dueOn: days(4), note: "December restock", memberId: mKemi.id },
  ]);

  // A few sales: counter sales, a paid delivery and an unpaid online order.
  const sale = async (items: [string, number][], opts: Partial<Parameters<typeof placeOrder>[1]> = {}) =>
    db.transaction(async (tx) => {
      const [fresh] = await tx.select().from(shops).where(eq(shops.id, shop.id));
      const priced = await placeOrder(tx, {
        shop: fresh,
        items: items.map(([slug, quantity]) => ({ productId: bySlug(slug).id, quantity })),
        channel: "shop",
        fulfilment: "in_shop",
        paidNow: true,
        memberId: mKemi.id,
        ...opts,
      });
      return priced.commit();
    });
  await sale([["parboiled-rice-5kg", 1], ["groundnut-oil-1-litre", 2]]);
  await sale([["tomato-paste-6-tins", 2], ["bathing-soap-4", 1]]);
  await sale([["wall-charger-20w", 1]]);
  await sale([["evaporated-milk-12-tins", 1], ["detergent-900g", 1]], {
    fulfilment: "delivery",
    customer: { name: "Ngozi Okafor", phone: "08100000001", address: "7 Bode Thomas Street", area: "Surulere" },
  });
  await sale([["power-bank-10000", 1]], {
    channel: "online",
    fulfilment: "delivery",
    paidNow: false,
    customer: { name: "Aisha Lawal", phone: "08100000002", address: "22 Akoka Road", area: "Akoka" },
  });
  void mMusa;

  console.log("Seeded Kemi’s Corner.");
  console.log("Shop:      http://localhost:3000/kemis-corner");
  console.log("Dashboard: sign in as kemi@example.com / storefront-demo (owner)");
  console.log("           or tunde@example.com / storefront-demo (stock keeper, needs approval)");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
