import fs from "node:fs";
import path from "node:path";
import { api, listFiles, publicUrl, sql, uploadFile } from "./db";

export const PASSWORD = "Test-pass-12345";
export const USERS = {
  admin: "e2e-admin@example.com",
  a: "e2e-a@example.com",
  b: "e2e-b@example.com",
} as const;

/** Stable ids, so a scenario can point at a row without reading it back first. */
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const COLLECTIONS = { newborn: uuid(101), firsts: uuid(102), inactive: uuid(103) } as const;

/** Rates that all differ from the defaults in adminSettings.store.ts, so a fallback to the defaults is visible. */
export const SHIPPING = { dubai: 5, abuDhabi: 18, sharjah: 12, ajman: 22, ummAlQuwain: 27, rasAlKhaimah: 27, fujairah: 27 } as const;
export const STORE = {
  email: "shop@example.com",
  phone: "+971500000001",
  whatsapp: "+971500000001",
  instagram: "mashaer.e2e",
  facebook: "mashaer.e2e",
  address: "Dubai, UAE",
} as const;

const PUBLIC_DIR = path.resolve(__dirname, "../../../public");
const BUCKET = "product-images";

// The shop's own photos (JPEG data despite the .png names), uploaded once and reused by every reset.
const PHOTO_FILES = {
  necklaces: { source: "necklaces.png", path: "e2e/necklaces.jpg" },
  bracelets: { source: "bracelets.png", path: "e2e/bracelets.jpg" },
  earrings: { source: "earrings.png", path: "e2e/earrings.jpg" },
  child: { source: "child.png", path: "e2e/child.jpg" },
  cover: { source: "child.png", path: "collections/e2e-cover.jpg" },
} as const;

type PhotoName = keyof typeof PHOTO_FILES;
export const photoUrl = (name: PhotoName) => publicUrl(BUCKET, PHOTO_FILES[name].path);
export const FIXTURE_FILES: string[] = Object.values(PHOTO_FILES).map((file) => file.path);

let photosChecked = false;

/** Uploads the fixture photos that are missing. They stay in the bucket, so one check per run is enough. */
async function ensurePhotos(): Promise<void> {
  if (photosChecked) return;
  const present = new Set([...(await listFiles(BUCKET, "e2e/")), ...(await listFiles(BUCKET, "collections/"))]);
  for (const file of Object.values(PHOTO_FILES)) {
    if (present.has(file.path)) continue;
    await uploadFile(BUCKET, file.path, fs.readFileSync(path.join(PUBLIC_DIR, file.source)), "image/jpeg");
  }
  photosChecked = true;
}

type ProductSeed = {
  n: number;
  slug: string;
  ar: string;
  en: string;
  price: number;
  category: string;
  collection: string | null;
  photos: PhotoName[];
  featured?: boolean;
  active?: boolean;
};

const PRODUCTS: ProductSeed[] = [
  { n: 1, slug: "e2e-star-necklace", ar: "قلادة النجمة الذهبية", en: "Gold Star Necklace", price: 450, category: "cat-necklaces", collection: COLLECTIONS.newborn, photos: ["necklaces", "bracelets", "earrings", "child"], featured: true },
  { n: 2, slug: "e2e-kids-bracelet", ar: "سوار الأطفال الذهبي", en: "Kids Gold Bracelet", price: 380, category: "cat-bracelets", collection: COLLECTIONS.newborn, photos: ["bracelets", "necklaces", "child", "earrings"], featured: true },
  { n: 3, slug: "e2e-heart-earrings", ar: "أقراط القلب الصغير", en: "Little Heart Earrings", price: 320, category: "cat-earrings", collection: COLLECTIONS.firsts, photos: ["earrings", "child"] },
  { n: 4, slug: "e2e-initial-ring", ar: "خاتم الحرف الأول", en: "Initial Ring", price: 290, category: "cat-rings", collection: COLLECTIONS.firsts, photos: ["child"] },
  { n: 5, slug: "e2e-moon-necklace", ar: "قلادة القمر", en: "Moon Necklace", price: 410, category: "cat-necklaces", collection: COLLECTIONS.newborn, photos: ["necklaces"] },
  { n: 6, slug: "e2e-pearl-bracelet", ar: "سوار اللؤلؤ الناعم", en: "Soft Pearl Bracelet", price: 360, category: "cat-bracelets", collection: COLLECTIONS.firsts, photos: ["bracelets"] },
  { n: 7, slug: "e2e-hoop-earrings", ar: "أقراط الحلقة الذهبية", en: "Gold Hoop Earrings", price: 300, category: "cat-earrings", collection: null, photos: ["earrings"] },
  { n: 8, slug: "e2e-baby-bangle", ar: "إسورة المولود", en: "Baby Bangle", price: 520, category: "cat-baby", collection: COLLECTIONS.newborn, photos: ["child"] },
  { n: 9, slug: "e2e-name-necklace", ar: "قلادة الاسم", en: "Name Necklace", price: 470, category: "cat-necklaces", collection: null, photos: [] },
  { n: 10, slug: "e2e-flower-earrings", ar: "أقراط الزهرة", en: "Flower Earrings", price: 280, category: "cat-earrings", collection: COLLECTIONS.firsts, photos: ["earrings"] },
  { n: 11, slug: "e2e-hidden-ring", ar: "خاتم غير منشور", en: "Unpublished Ring", price: 200, category: "cat-rings", collection: COLLECTIONS.newborn, photos: ["child"], active: false },
  { n: 12, slug: "e2e-hidden-bracelet", ar: "سوار غير منشور", en: "Unpublished Bracelet", price: 210, category: "cat-bracelets", collection: null, photos: [], active: false },
];

export const product = (n: number) => {
  const seed = PRODUCTS.find((p) => p.n === n);
  if (!seed) throw new Error(`no fixture product ${n}`);
  return { id: uuid(n), slug: seed.slug, ar: seed.ar, en: seed.en, price: seed.price };
};

export const ORDERS = { aPending: "HK-E2E-0001", aDelivered: "HK-E2E-0002", b: "HK-E2E-0101" } as const;
/** `aPending` and `b` have a memory with PIN 1234. `aDelivered` is still unset. */
export const TOKENS = { aPending: "e2etok0001", aDelivered: "e2etok0002", b: "e2etok0101" } as const;
export const PIN = "1234";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** A new pending order, as if a customer had just checked out. */
export async function addOrder(id: string, userId: string): Promise<void> {
  await api("POST", "/rest/v1/orders", {
    id,
    user_id: userId,
    customer_name: "New Customer",
    email: USERS.a,
    subtotal: 300,
    shipping: 5,
    total: 305,
    status: "pending",
    qr_choice: "per_order",
    shipping_address: { fullName: "New Customer", email: "", phone: "0501234567", addressLine: "Street 1", city: "Dubai", emirate: "dubai", postalCode: "", notes: "" },
    payment_method: "card",
    qr_tokens: [],
    qr_token_labels: [],
    qr_token_product_ids: [],
  });
}

const REQUEST_EMAIL = "e2e-request@example.com";

/** `count` custom-design requests named "`label` 01"…, the first one the newest, `hoursAgo` hours old. */
export function addCustomRequests(count: number, label: string, hoursAgo = 0): void {
  const rows = Array.from({ length: count }, (_, i) => {
    const name = `${label} ${String(i + 1).padStart(2, "0")}`;
    const message = JSON.stringify({
      source: "mashaer-bespoke-v1",
      piece: "necklace",
      idea: "قلادة باسم المولودة مع نجمة صغيرة",
      budget: "1500to3000",
      occasion: "ولادة",
      desiredDate: "",
      name,
      phone: `+9715000${String(i + 100).padStart(5, "0")}`,
      email: "",
      emirate: "dubai",
      contactMethod: "whatsapp",
      locale: "ar",
      productSlug: "",
      references: [],
      status: "new",
    });
    return `('${name}', '${REQUEST_EMAIL}', 'custom', '${message.replace(/'/g, "''")}', now() - interval '${hoursAgo + i} hours')`;
  });
  sql(`insert into public.contact_messages (name, email, topic, message, created_at) values ${rows.join(",")}`);
}

/** An extra account for scenarios that destroy it. The next `reset()` removes it if it is still there. */
export async function createUser(email: string): Promise<string> {
  const user = await api<{ id: string }>("POST", "/auth/v1/admin/users", { email, password: PASSWORD, email_confirm: true });
  return user.id;
}

export async function deleteUser(id: string): Promise<void> {
  await api("DELETE", `/auth/v1/admin/users/${id}`);
}

export type Seeded = { admin: string; a: string; b: string };

/**
 * Rebuilds the whole data set on the LOCAL stack, so every scenario starts from the same state.
 * Each `sql()` is a `docker exec` (about 135 ms), so the SQL runs in two batches and
 * the REST inserts that do not depend on each other run together.
 */
export async function reset(): Promise<Seeded> {
  await ensurePhotos();
  const keep = Object.values(USERS).map((email) => `'${email}'`).join(", ");
  const existing = sql(`
    delete from public.bespoke_offers;
    delete from public.memories;
    delete from public.order_items;
    delete from public.orders;
    delete from public.wishlist;
    delete from public.addresses;
    delete from public.products;
    delete from public.collections;
    delete from public.contact_messages where email = '${REQUEST_EMAIL}';
    delete from auth.users where email not in (${keep});
    select email || '|' || id from auth.users where email in (${keep});
  `);
  const ids = new Map<string, string>();
  for (const line of existing.split("\n")) {
    const match = /^(\S+@\S+)\|([0-9a-f-]{36})$/.exec(line.trim());
    if (match) ids.set(match[1], match[2]);
  }
  const userId = async (email: string) =>
    ids.get(email) ??
    (await api<{ id: string }>("POST", "/auth/v1/admin/users", { email, password: PASSWORD, email_confirm: true })).id;
  const [admin, a, b] = await Promise.all([userId(USERS.admin), userId(USERS.a), userId(USERS.b)]);

  const address = (fullName: string, city: string, emirate: string) => ({ fullName, email: "", phone: "0501234567", addressLine: "Street 1", city, emirate, postalCode: "", notes: "" });
  await Promise.all([
    api("PATCH", "/rest/v1/admin_settings?id=eq.1", { data: { store: STORE, shipping: SHIPPING } }),
    api("POST", "/rest/v1/collections", [
      { id: COLLECTIONS.newborn, slug: "e2e-newborn", name: { ar: "هدايا المواليد", en: "Newborn Gifts" }, description: { ar: "أول هدية", en: "A first gift" }, image: photoUrl("cover"), sort_order: 0, is_active: true, created_at: daysAgo(30) },
      { id: COLLECTIONS.firsts, slug: "e2e-firsts", name: { ar: "اللحظات الأولى", en: "First Moments" }, description: { ar: "لحظات لا تُنسى", en: "Moments to keep" }, image: null, sort_order: 1, is_active: true, created_at: daysAgo(29) },
      { id: COLLECTIONS.inactive, slug: "e2e-soon", name: { ar: "قريباً", en: "Coming Soon" }, description: { ar: "", en: "" }, image: null, sort_order: 2, is_active: false, created_at: daysAgo(28) },
    ]).then(() =>
      api(
        "POST",
        "/rest/v1/products",
        PRODUCTS.map((p) => ({
          id: uuid(p.n),
          slug: p.slug,
          name: { ar: p.ar, en: p.en },
          short_description: { ar: "وصف قصير", en: "Short description" },
          description: { ar: "وصف القطعة", en: "Piece description" },
          price: p.price,
          category_id: p.category,
          collection_id: p.collection,
          images: p.photos.map(photoUrl),
          is_featured: p.featured ?? false,
          is_active: p.active ?? true,
          // Newest first is the shop's default order, so product 1 leads the grid.
          created_at: daysAgo(p.n),
        })),
      ),
    ),
    api("POST", "/rest/v1/orders", [
      { id: ORDERS.aPending, user_id: a, customer_name: "Customer A", email: USERS.a, subtotal: 450, shipping: 5, total: 455, status: "pending", qr_choice: "per_piece", shipping_address: address("Customer A", "Dubai", "dubai"), payment_method: "card", qr_tokens: [TOKENS.aPending], qr_token_labels: ["Gold Star Necklace"], qr_token_product_ids: [uuid(1)], created_at: daysAgo(2) },
      { id: ORDERS.aDelivered, user_id: a, customer_name: "Customer A", email: USERS.a, subtotal: 760, shipping: 5, total: 765, status: "delivered", qr_choice: "per_order", shipping_address: address("Customer A", "Dubai", "dubai"), payment_method: "card", qr_tokens: [TOKENS.aDelivered], qr_token_labels: ["Order"], qr_token_product_ids: [], created_at: daysAgo(10) },
      { id: ORDERS.b, user_id: b, customer_name: "Customer B", email: USERS.b, subtotal: 320, shipping: 12, total: 332, status: "pending", qr_choice: "per_piece", shipping_address: address("Customer B", "Sharjah", "sharjah"), payment_method: "card", qr_tokens: [TOKENS.b], qr_token_labels: ["Little Heart Earrings"], qr_token_product_ids: [uuid(3)], created_at: daysAgo(1) },
    ]),
    api("POST", "/rest/v1/addresses", [
      { user_id: a, full_name: "Customer A", phone: "0501234567", address_line: "A Street 1", city: "Dubai", emirate: "dubai", is_default: true },
      { user_id: b, full_name: "Customer B", phone: "0507654321", address_line: "B Street 9", city: "Sharjah", emirate: "sharjah", is_default: true },
    ]),
  ]);

  // These need both the products and the orders.
  await Promise.all([
    api("POST", "/rest/v1/order_items", [
      { order_id: ORDERS.aPending, product_id: uuid(1), name: { ar: product(1).ar, en: product(1).en }, qty: 1, price: 450 },
      { order_id: ORDERS.aDelivered, product_id: uuid(2), name: { ar: product(2).ar, en: product(2).en }, qty: 2, price: 380 },
      { order_id: ORDERS.b, product_id: uuid(3), name: { ar: product(3).ar, en: product(3).en }, qty: 1, price: 320 },
    ]),
    api("POST", "/rest/v1/wishlist", [
      { user_id: a, product_id: uuid(1) },
      { user_id: a, product_id: uuid(2) },
      { user_id: b, product_id: uuid(3) },
    ]),
  ]);
  sql(`
    update public.profiles set full_name = 'Admin', phone = null, is_admin = true where id = '${admin}';
    update public.profiles set full_name = 'Customer A', phone = null, is_admin = false where id = '${a}';
    update public.profiles set full_name = 'Customer B', phone = null, is_admin = false where id = '${b}';
    insert into public.memories (token, order_id, product_id, product_label, pin_hash, title, message) values
      ('${TOKENS.aPending}', '${ORDERS.aPending}', '${uuid(1)}', 'Gold Star Necklace', crypt('${PIN}', gen_salt('bf')), 'Memory of A', 'A test memory'),
      ('${TOKENS.b}', '${ORDERS.b}', '${uuid(3)}', 'Little Heart Earrings', crypt('${PIN}', gen_salt('bf')), 'Memory of B', 'Another test memory');
  `);

  return { admin, a, b };
}
