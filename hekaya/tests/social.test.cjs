const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(code, { module: loaded, exports: loaded.exports, require: (id) => (id in mocks ? mocks[id] : require(id)), process: { env: {} }, URL, AbortSignal }, { filename: file });
  return loaded.exports;
}

const utils = load("src/lib/utils.ts");
const { instagramUrl, facebookUrl } = utils;

/** brandProfileUrls without its cache, reading the given settings row. */
function brandProfiles(answer) {
  let signal;
  const query = { select: () => query, eq: () => query, abortSignal: (s) => ((signal = s), query), maybeSingle: async () => (typeof answer === "function" ? answer(signal) : answer) };
  return load("src/lib/brandProfiles.ts", {
    "next/cache": { unstable_cache: (read) => read },
    "@/lib/supabase/public": { createPublicClient: () => ({ from: () => query }) },
    "@/lib/utils": utils,
  });
}
const saved = (store) => ({ data: { data: { store } }, error: null });

/** The structured data script that the root layout writes for the given settings row. */
async function structuredData(answer) {
  const font = () => ({ variable: "" });
  const { default: RootLayout } = load("src/app/layout.tsx", {
    "next/font/google": { Cormorant_Garamond: font, Inter: font, Amiri: font, Noto_Sans_Arabic: font },
    "next/headers": { cookies: async () => new Map(), headers: async () => new Map() },
    "@/lib/splash": { entersFromOutside: () => false },
    "./globals.css": {},
    "@/components/layout/SiteChrome": { SiteChrome: "div" },
    "@/components/Providers": { Providers: "div" },
    "@/lib/locale": load("src/lib/locale.ts"),
    "@/lib/brandProfiles": brandProfiles(answer),
  });
  const html = await RootLayout({ children: null });
  const script = html.props.children.props.children[0].props.dangerouslySetInnerHTML.__html;
  return { script, organization: JSON.parse(script)[0] };
}

test("a settings handle becomes a profile URL, with or without @ or /", () => {
  assert.equal(instagramUrl("Mashaer.jewellery"), "https://instagram.com/Mashaer.jewellery");
  assert.equal(instagramUrl("@Mashaer.jewellery"), "https://instagram.com/Mashaer.jewellery");
  assert.equal(facebookUrl("/Mashaer.jewellery "), "https://facebook.com/Mashaer.jewellery");
});

test("a blank or missing handle gives no URL", () => {
  assert.equal(instagramUrl(""), null);
  assert.equal(instagramUrl("  "), null);
  assert.equal(facebookUrl(undefined), null);
});

test("the brand's structured data lists the profiles saved in the settings", async () => {
  const both = await structuredData(saved({ instagram: "mashaer.ig", facebook: "mashaer.fb" }));
  assert.deepEqual(both.organization.sameAs, ["https://instagram.com/mashaer.ig", "https://facebook.com/mashaer.fb"]);
  const one = await structuredData(saved({ instagram: "mashaer.ig", facebook: "" }));
  assert.deepEqual(one.organization.sameAs, ["https://instagram.com/mashaer.ig"]);
});

test("no saved profile, no settings row or a failed read leaves sameAs out", async () => {
  for (const answer of [saved({ instagram: "", facebook: "" }), { data: null, error: null }, { data: null, error: new Error("offline") }]) {
    const { organization } = await structuredData(answer);
    assert.equal(organization.name, "Mashaer Jewellery");
    assert.equal("sameAs" in organization, false);
  }
});

test("a failed settings read throws, so it is never cached as an empty list", async () => {
  await assert.rejects(brandProfiles({ data: null, error: new Error("offline") }).brandProfileUrls(), /offline/);
});

test("a database that never answers holds the page for about two seconds, not longer", { timeout: 5000 }, async () => {
  const silent = (signal) => new Promise((resolve) => {
    const alive = setTimeout(() => {}, 10_000);
    signal.addEventListener("abort", () => { clearTimeout(alive); resolve({ data: null, error: new Error("aborted") }); });
  });
  const { organization } = await structuredData(silent);
  assert.equal("sameAs" in organization, false);
});

test("a handle holding a script tag cannot close the structured data script", async () => {
  const handle = "x</script><script>alert(1)</script>";
  const { script, organization } = await structuredData(saved({ instagram: handle }));
  assert.equal(script.includes("<"), false);
  assert.deepEqual(organization.sameAs, [`https://instagram.com/${handle}`]);
});
