/** Everything a worker can be allowed to do. The owner role can always do all of it. */
export const PERMISSIONS = [
  { key: "products.edit", label: "Add and edit products" },
  { key: "products.approve", label: "Approve products for the shelves" },
  { key: "prices.edit", label: "Change prices" },
  { key: "stock.adjust", label: "Receive and adjust stock" },
  { key: "sales.record", label: "Record sales" },
  { key: "discounts.manage", label: "Create and end discounts" },
  { key: "money.view", label: "See money in and out" },
  { key: "money.record", label: "Record expenses" },
  { key: "customers.manage", label: "Manage customers" },
  { key: "suppliers.manage", label: "Manage suppliers" },
  { key: "deliveries.update", label: "Update deliveries" },
  { key: "workers.manage", label: "Invite and remove workers" },
  { key: "shop.settings", label: "Change shop details and look" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key) as Permission[];

export function isPermission(value: string): value is Permission {
  return (PERMISSION_KEYS as string[]).includes(value);
}

/** Roles every new shop starts with. The owner can rename them, change them or add more. */
export const STARTER_ROLES: { name: string; permissions: Permission[] }[] = [
  {
    name: "Manager",
    permissions: [
      "products.edit",
      "products.approve",
      "prices.edit",
      "stock.adjust",
      "sales.record",
      "discounts.manage",
      "money.view",
      "money.record",
      "customers.manage",
      "suppliers.manage",
      "deliveries.update",
    ],
  },
  { name: "Cashier", permissions: ["sales.record", "customers.manage", "deliveries.update"] },
  { name: "Stock keeper", permissions: ["products.edit", "stock.adjust", "suppliers.manage"] },
  { name: "Rider", permissions: ["deliveries.update"] },
];
