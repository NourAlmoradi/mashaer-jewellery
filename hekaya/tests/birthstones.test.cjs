const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(code, { module: loaded, exports: loaded.exports, require: (id) => (id in mocks ? mocks[id] : require(id)), AbortSignal }, { filename: file });
  return loaded.exports;
}
/** Objects made inside the test sandbox have another realm's prototypes, which deepEqual rejects. */
const plain = (value) => JSON.parse(JSON.stringify(value));

const months = load("src/lib/birthstones.ts", { "@/lib/i18n": load("src/lib/i18n.ts") });
const { birthstones, monthEditions } = months;
const [january, february, march] = birthstones;

const NOTHING_SAVED = { hidden: [], stories: {} };
const linked = (stone, extra = {}) => ({ id: "c-" + stone.number, slug: stone.slug, name: { ar: "اسم جديد", en: "New name" }, description: { ar: "وصف جديد", en: "New line" }, image: "/new.jpg", isActive: true, ...extra });
const piece = (stone, extra = {}) => ({ id: "p", collection: "c-" + stone.number, isActive: true, ...extra });

test("with nothing saved, all twelve months keep their own words, photo and stone", () => {
  const editions = monthEditions([], [], NOTHING_SAVED);
  assert.equal(editions.length, 12);
  for (const [i, month] of editions.entries()) {
    const stone = birthstones[i];
    assert.equal(month.visible, true);
    assert.deepEqual(
      [month.name, month.description, month.story, month.cover, month.gem].map(plain),
      [stone.name, stone.description, stone.story, stone.cover, stone.gem].map(plain),
    );
    assert.equal(month.href, undefined);
  }
});

test("a month shows the name, card sentence and photo of its collection", () => {
  const [month, next] = monthEditions([linked(january)], [], NOTHING_SAVED);
  assert.deepEqual(plain(month.name), { ar: "اسم جديد", en: "New name" });
  assert.deepEqual(plain(month.description), { ar: "وصف جديد", en: "New line" });
  assert.equal(month.cover, "/new.jpg");
  assert.equal(month.gem, january.gem);
  assert.equal(next.cover, february.cover);
});

test("a sentence or photo left empty falls back to the original, one language at a time", () => {
  const settings = { hidden: [], stories: { [january.slug]: { ar: "جملة الرئيسية", en: "  " } } };
  const [month] = monthEditions([linked(january, { image: undefined, description: { ar: " ", en: "New line" } })], [], settings);
  assert.deepEqual(plain(month.description), { ar: january.description.ar, en: "New line" });
  assert.deepEqual(plain(month.story), { ar: "جملة الرئيسية", en: january.story.en });
  assert.equal(month.cover, january.cover);
});

test("a collection that is not active changes nothing", () => {
  const [month] = monthEditions([linked(january, { isActive: false })], [piece(january)], NOTHING_SAVED);
  assert.deepEqual(plain(month.name), plain(january.name));
  assert.equal(month.cover, january.cover);
  assert.equal(month.href, undefined);
});

test("a month links to its pieces only while it has active ones", () => {
  const href = (...pieces) => monthEditions([linked(january)], pieces, NOTHING_SAVED)[0].href;
  assert.equal(href(), undefined);
  assert.equal(href(piece(january, { isActive: false })), undefined);
  assert.equal(href(piece(february)), undefined);
  assert.equal(href(piece(january, { isActive: false }), piece(january)), "/products?collection=c-01");
});

test("a hidden month is marked, and the order stays January to December", () => {
  const editions = plain(monthEditions([linked(march)], [], { hidden: [march.slug, "birthstone-99"], stories: {} }));
  assert.deepEqual(editions.filter((m) => !m.visible).map((m) => m.slug), [march.slug]);
  assert.deepEqual(editions.map((m) => m.index), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

/** The server's read, without its cache. `answers` gives one reply per table. */
function monthSetup(answers) {
  const calls = {};
  let read;
  const { monthSetup } = load("src/lib/monthSetup.ts", {
    "next/cache": { unstable_cache: (fn) => (read = fn) },
    "@/lib/birthstones": months,
    "@/lib/supabase/catalog": { mapCollection: (row) => ({ id: row.id, slug: row.slug }) },
    "@/lib/supabase/public": {
      createPublicClient: () => ({
        from: (table) => {
          let signal;
          const reply = () => (typeof answers[table] === "function" ? answers[table](signal) : answers[table]);
          const query = {
            select: () => query,
            eq: () => query,
            in: (column, values) => ((calls[column] = [...values]), query),
            abortSignal: (s) => ((signal = s), query),
            maybeSingle: async () => reply(),
            then: (done, failed) => Promise.resolve(reply()).then(done, failed),
          };
          return query;
        },
      }),
    },
  });
  return { monthSetup, read: () => read(), calls };
}
const ORIGINAL = { settings: NOTHING_SAVED, collections: [] };
const row = (data) => ({ data: { data }, error: null });
const rows = (...data) => ({ data, error: null });
const failure = { data: null, error: new Error("offline") };

test("the server reads the saved months and only the months' collections", async () => {
  const { monthSetup: setup, calls } = monthSetup({
    admin_settings: row({ store: {}, birthstones: { hidden: [march.slug] } }),
    collections: rows({ id: "c-01", slug: january.slug }),
  });
  assert.deepEqual(plain(await setup()), { settings: { hidden: [march.slug], stories: {} }, collections: [{ id: "c-01", slug: january.slug }] });
  assert.deepEqual(calls.slug, plain(birthstones).map((stone) => stone.slug));
});

test("with no saved months, or no settings row, the server gives the original months", async () => {
  for (const settings of [row({ store: {} }), { data: null, error: null }]) {
    assert.deepEqual(plain(await monthSetup({ admin_settings: settings, collections: rows() }).monthSetup()), ORIGINAL);
  }
});

test("a failed read gives the original months, and throws inside so it is never cached", async () => {
  for (const answers of [{ admin_settings: failure, collections: rows() }, { admin_settings: row({}), collections: failure }]) {
    const { monthSetup: setup, read } = monthSetup(answers);
    assert.deepEqual(plain(await setup()), ORIGINAL);
    await assert.rejects(read(), /offline/);
  }
});

test("a database that never answers holds the page for about two seconds, not longer", { timeout: 5000 }, async () => {
  const silent = (signal) => new Promise((resolve) => {
    const alive = setTimeout(() => {}, 10_000);
    signal.addEventListener("abort", () => { clearTimeout(alive); resolve(failure); });
  });
  assert.deepEqual(plain(await monthSetup({ admin_settings: silent, collections: silent }).monthSetup()), ORIGINAL);
});

test("a save in the admin drops the server's copy of the months, and nobody else can", async () => {
  const dropped = [];
  let copy;
  const monthSetup = load("src/lib/monthSetup.ts", {
    "next/cache": { unstable_cache: (fn, _key, options) => ((copy = options), fn) },
    "@/lib/birthstones": months,
    "@/lib/supabase/catalog": {},
    "@/lib/supabase/public": {},
  });
  for (const [isAdmin, status, tags] of [[false, 403, []], [true, 200, plain(copy.tags)]]) {
    const { POST } = load("src/app/api/admin/months/route.ts", {
      "next/cache": { revalidateTag: (tag) => dropped.push(tag) },
      "@/lib/bespokeAdmin": { isBespokeAdmin: async () => isAdmin },
      "@/lib/monthSetup": monthSetup,
    });
    assert.equal((await POST()).status, status);
    assert.deepEqual(dropped, tags);
  }
});

/** The admin's settings store over one row. `db.refuse` makes the next writes fail. */
function settingsStore(data) {
  const db = { data, writes: 0, refuse: false };
  const read = async () => {
    const data = plain(db.data);
    await db.wait;
    return { data: { data }, error: null };
  };
  const write = async (value) => {
    if (db.refuse) return { error: new Error("refused") };
    db.writes++;
    db.data = plain(value.data);
    return { error: null };
  };
  const { useAdminSettings } = load("src/stores/adminSettings.store.ts", {
    "@/lib/supabase/client": {
      createClient: () => ({
        from: () => ({
          select: () => ({ eq: () => ({ single: read, maybeSingle: read }) }),
          update: (value) => ({ eq: () => write(value) }),
        }),
      }),
    },
    "@/lib/freshness": { HOURLY: {}, registerFreshness() {} },
  });
  return { db, settings: () => useAdminSettings.getState() };
}

test("saving the months keeps what another page has saved since, and the other way round", async () => {
  const { db, settings } = settingsStore({ store: { email: "a@example.com" }, shipping: { dubai: 5 }, later: 1 });
  await settings().load();
  assert.deepEqual(plain(settings().birthstones), NOTHING_SAVED);

  db.data.shipping = { dubai: 9 };
  await settings().setMonth(march.slug, { visible: false });
  assert.deepEqual(db.data, { store: { email: "a@example.com" }, shipping: { dubai: 9 }, later: 1, birthstones: { hidden: [march.slug], stories: {} } });

  db.data.birthstones = { hidden: [], stories: {} };
  await settings().setStore({ email: "b@example.com" });
  assert.deepEqual(db.data.birthstones, { hidden: [], stories: {} });
  assert.equal(db.data.store.email, "b@example.com");
});

test("a change to one month keeps what another device has saved for the others", async () => {
  const { db, settings } = settingsStore({ birthstones: { hidden: [], stories: {} } });
  await settings().load();
  const sentence = { ar: "جملة", en: "Line" };
  db.data.birthstones = { hidden: [march.slug], stories: { [february.slug]: sentence } };

  await settings().setMonth(january.slug, { visible: false });
  const saved = { hidden: [march.slug, january.slug], stories: { [february.slug]: sentence } };
  assert.deepEqual(db.data.birthstones, saved);
  assert.deepEqual(plain(settings().birthstones), saved);

  await settings().setMonth(january.slug, { story: sentence });
  assert.deepEqual(db.data.birthstones, { hidden: saved.hidden, stories: { [february.slug]: sentence, [january.slug]: sentence } });
});

test("a read that began before a save does not bring the old values back", async () => {
  const { db, settings } = settingsStore({ birthstones: { hidden: [], stories: {} } });
  await settings().load();
  let release;
  db.wait = new Promise((resolve) => (release = resolve));
  const slowRead = settings().refresh();
  db.wait = undefined;
  await settings().setMonth(march.slug, { visible: false });
  release();
  await slowRead;
  assert.deepEqual(plain(settings().birthstones.hidden), [march.slug]);
});

test("a refused save puts the months back and tells the caller", async () => {
  const { db, settings } = settingsStore({ birthstones: { hidden: [january.slug], stories: {} } });
  await settings().load();
  db.refuse = true;
  await assert.rejects(settings().setMonth(january.slug, { visible: true }), /refused/);
  assert.deepEqual(plain(settings().birthstones.hidden), [january.slug]);
});

test("the months cannot be saved before the saved row was read", async () => {
  const { db, settings } = settingsStore({ birthstones: { hidden: [january.slug], stories: {} } });
  await assert.rejects(settings().setMonth(january.slug, { visible: true }), /not been read/);
  assert.equal(db.writes, 0);
});
