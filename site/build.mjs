// Builds the Haze website into site/dist.
//
//   node build.mjs           build the site
//   node build.mjs --serve   build it and serve it at http://localhost:8080
//
// The WebAssembly engine must be built first, with `python wasm/build.py` from the repository root.
// Every example's output is precomputed here with the native `haze` binary when it exists (it's
// much faster for the slow examples), or with the WebAssembly build otherwise; the two give the
// same output.
import { build } from "esbuild";
import { presets, examples as EXAMPLES, docSections as DOC_SECTIONS } from "./catalog.mjs";
import { homePage, projectsPage } from "./front-pages.mjs";
import { marked } from "marked";
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { deflateRawSync } from "node:zlib";
import { createServer } from "node:http";
import { join, dirname, basename, relative, extname, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blockOutput, isSourceExcerpt, readEssay, readSigns, signEquation } from "./literate.mjs";

const SITE = dirname(fileURLToPath(import.meta.url));
const REPO = join(SITE, "..");
const DIST = join(SITE, "dist");
const ENGINE = join(SITE, "public", "engine");
const GITHUB = "https://github.com/ritabratamaiti/haze-lang";
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---- checking examples -------------------------------------------------------------------
if (!existsSync(join(ENGINE, "haze.mjs"))) {
  console.error("site/public/engine/haze.mjs is missing; build it first with `python wasm/build.py`");
  process.exit(1);
}
const nativeBin = join(REPO, ".lake", "build", "bin", process.platform === "win32" ? "haze.exe" : "haze");
const { default: createHaze } = await import(pathToFileURL(join(ENGINE, "haze.mjs")).href);
const wasm = await createHaze();
if (wasm._haze_init() !== 0) throw new Error("the WebAssembly engine failed to start");

function checkWasm(src) {
  const p = wasm.stringToNewUTF8(src);
  const out = wasm._haze_json(p);
  wasm._free(p);
  const s = wasm.UTF8ToString(out);
  wasm._free(out);
  return s;
}

const tmp = join(SITE, ".tmp");
mkdirSync(tmp, { recursive: true });
function check(src, { native = false } = {}) {
  let json;
  if (native && existsSync(nativeBin)) {
    const f = join(tmp, "main.hz");
    writeFileSync(f, src);
    try { json = execFileSync(nativeBin, ["--json", f], { encoding: "utf8" }); } catch (e) { json = e.stdout; }
  } else json = checkWasm(src);
  // keep only what the pages render; the file name is the same everywhere
  return json.split("\n").filter((l) => l.trim()).map((l) => ({ ...JSON.parse(l), file: "main.hz" }));
}

// ---- content -----------------------------------------------------------------------------
const PRESETS = presets.map(([id, title, blurb]) => {
  const code = read(join(SITE, "content", "presets", `${id}.hz`)).trimEnd() + "\n";
  return { id, title, blurb, code, records: check(code) };
});

const HERO = {};
const heroSrc = (await import(pathToFileURL(join(SITE, "src", "hero-model.mjs")).href)).heroModel;
for (let pct = 1; pct <= 30; pct++) {
  for (const idem of [false, true]) {
    const rec = check(heroSrc((pct / 100).toString(), idem)).find((r) => r.kind === "prob");
    HERO[`${pct}:${idem}`] = rec.belief;
  }
}

const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const TOUR = read(join(SITE, "content", "tour.md")).split(/^## /m).filter((s) => s.trim()).map((part) => {
  const [title, ...rest] = part.split("\n");
  const body = rest.join("\n");
  const code = (body.match(/```haze\n([\s\S]*?)```/) ?? [, ""])[1];
  const prose = body.replace(/```haze\n[\s\S]*?```/, "");
  return { id: slug(title), title, html: `<h2>${esc(title)}</h2>` + marked.parse(prose), code, records: check(code) };
});

const SLOW = new Set(["examples/Gallery/chip_design.hz", "examples/Gallery/production_test.hz"]);
const GALLERY = EXAMPLES.map(([path, field, title, desc]) => {
  const code = read(join(REPO, path));
  return { id: slug(path), path, field, title, desc, code, records: check(code, { native: true }), slow: SLOW.has(path) };
});

// ---- docs --------------------------------------------------------------------------------
const SITE_URL = "https://haze-lang.pages.dev/";
const DOCS = DOC_SECTIONS.flatMap(([section, pages]) => pages.map(([id, label, path, summary]) => ({ id, label, path, summary, section })));

const KEYWORDS = new Set(("logic enum param input def observe system var step claim theorem with prob if then else let in " +
  "forall exists match and or not implies is very assert skip always eventually after given explore steps until").split(" "));
const ATOMS = new Set(["true", "false", "crashed"]);
const TYPES = new Set(["Num", "Bool", "Deg"]);
const BUILTINS = new Set("flip bernoulli uniform binomial tri trap ramp_up ramp_down abs floor min max deg num".split(" "));
/** Static highlighting for Haze code on the docs pages, with the editor's colors. */
function highlightHaze(code) {
  const re = /(\/-[\s\S]*?-\/|--[^\n]*)|(#[a-z]+)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w']*)|([\s\S])/g;
  let out = "";
  for (const m of code.matchAll(re)) {
    const [t, com, dir, num, word] = m;
    const cls = com ? "com" : dir ? "kw" : num ? "num" : word ? (KEYWORDS.has(word) ? "kw" : TYPES.has(word) ? "ty" : ATOMS.has(word) ? "num" : BUILTINS.has(word) ? "fn" : "") : "";
    out += cls ? `<span class="t-${cls}">${esc(t)}</span>` : esc(t);
  }
  return out;
}
/** A playground link with the code in its hash, in the same format as src/share.ts. */
const playHash = (code) => "z" + deflateRawSync(Buffer.from(code, "utf8")).toString("base64url");
const unescapeHtml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

let blockId = 0;
function renderDoc(src, path, excerptSource) {
  const title = src.match(/^# (.*)$/m)?.[1] ?? "";
  const body = src.replace(/^# .*\n/, "");
  const firstPara = body.trim().split(/\n\s*\n/)[0].replace(/\n/g, " ");
  const blurb = firstPara.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*_]/g, "");
  let html = marked.parse(body);
  html = html.replace(/<h([23])>(.*?)<\/h\1>/g, (_, n, t) => `<h${n} id="${slug(unescapeHtml(t))}">${t}</h${n}>`);
  // links to the website become relative; links between documents stay on the site; the rest go to GitHub
  html = html.replace(/(href|src)="https:\/\/haze-lang\.pages\.dev\/([^"]*)"/g, (m, attr, rest) => `${attr}="@ROOT@${rest}"`);
  html = html.replace(/(href|src)="([^"#:@]+)(#[^"]*)?"/g, (m, attr, target, hash = "") => {
    const resolved = posix.normalize(posix.join(posix.dirname(path), target));
    const doc = DOCS.find((d) => d.path === resolved);
    if (doc) return `${attr}="@ROOT@docs/${doc.id}/${hash}"`;
    const kind = attr === "src" ? "raw" : "blob";
    return `${attr}="${GITHUB}/${kind}/main/${resolved}${hash}"`;
  });
  html = html.replace(/<pre><code class="language-haze">([\s\S]*?)<\/code><\/pre>/g, (_, escaped) => {
    const code = unescapeHtml(escaped);
    if (excerptSource !== undefined) {
      if (!isSourceExcerpt(code, excerptSource)) throw new Error(`${path}: quoted Haze does not match the model:\n${code}`);
      return `<pre class="essay-code"><code>${highlightHaze(code.trimEnd())}</code></pre>`;
    }
    const id = `code-${++blockId}`;
    // complete examples, the ones that check without errors, get a link to the playground
    const runs = !check(code).some((r) => r.severity === "error");
    const actions = `<div class="code-actions"><button class="btn small copy" data-copy="${id}">Copy code</button>` +
      (runs ? `<a href="@ROOT@play/#code=${playHash(code)}">Run this example</a>` : "") + "</div>";
    return `<div class="code-block"><pre class="code" id="${id}"><code>${highlightHaze(code)}</code></pre>${actions}</div>`;
  });
  // heading text comes out of marked HTML-escaped; unescape it so the table of contents escapes it once
  const headings = [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map(([, id, t]) => [id, unescapeHtml(t.replace(/<[^>]+>/g, ""))]);
  return { title, html, headings, blurb };
}

// ---- pages -------------------------------------------------------------------------------
const NAV = [["play/", "Playground"], ["tour/", "Tour"], ["gallery/", "Gallery"], ["made-with-haze/", "Made with Haze"], ["docs/", "Docs"], ["blog/", "Blog"]];
function layout({ root, path, title, description, body, script, data, wide, canonical, image }) {
  const nav = NAV.map(([href, label]) => `<a href="${root}${href}"${path.startsWith(href) ? ' class="active" aria-current="page"' : ""}>${label}</a>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="root" content="${root}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical !== undefined ? `<link rel="canonical" href="${SITE_URL}${canonical}">\n<meta property="og:url" content="${SITE_URL}${canonical}">\n` : ""}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE_URL}${image ?? "images/social-preview.png"}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}images/icon-dark.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}${uiAsset("styles.css")}">
<link rel="alternate" type="application/rss+xml" title="Haze blog" href="${SITE_URL}feed.xml">
</head>
<body class="${wide ? "play-page" : ""}">
<a class="skip-link" href="#main-content">Skip to content</a>
<header class="nav"><div class="wrap">
  <a class="brand" href="${root}" aria-label="Haze home"><picture><source media="(prefers-color-scheme: dark)" srcset="${root}images/icon-dark.svg"><img src="${root}images/icon-light.svg" alt="" width="32" height="32"></picture>Haze</a>
  <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
  <nav class="nav-links" id="site-nav" aria-label="Main">${nav}<a href="${GITHUB}">GitHub</a></nav>
</div></header>
<main id="main-content" tabindex="-1">${body}</main>
${wide ? "" : footer(root)}
${data ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` : ""}
<script type="module" src="${root}${uiAsset(`${script}.js`)}"></script>
</body>
</html>
`;
}

function footer(root) {
  return `<footer><div class="wrap colophon">
    <p>Haze 0.1 · © 2026 Ritabrata Maiti<br><a href="${GITHUB}/blob/main/LICENSE.md">Functional Source License</a>.
    Each release converts to Apache-2.0 after two years.</p>
    <nav aria-label="Project resources"><a href="${root}docs/reference/">Language reference</a>
    <a href="${GITHUB}/releases">Releases</a><a href="${GITHUB}/blob/main/CONTRIBUTING.md">Contributing</a>
    <a href="${GITHUB}/issues">Issues</a><a href="${root}feed.xml">RSS</a></nav>
  </div></footer>`;
}

const codeBlock = (id, code) => `<pre class="code" id="${id}">${esc(code)}</pre>`;
const INSTALL = [
  ["macos", "macOS · Linux", "curl -sSfL https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.sh | sh"],
  ["windows", "Windows", "irm https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.ps1 | iex"],
  ["docker", "Docker", 'docker run --rm -v "$PWD:/work" ghcr.io/ritabratamaiti/haze-lang model.hz'],
  ["action", "GitHub Action", "- uses: ritabratamaiti/setup-haze@v0.1.0\n  with:\n    version: v0.1.0\n    files: models/*.hz"],
  ["source", "From source", "git clone https://github.com/ritabratamaiti/haze-lang\ncd haze-lang && lake build\nlake exe haze --version"],
];

const fields = [...new Set(GALLERY.map((e) => e.field))];
const firstModel = PRESETS.find(p => p.id === "rough-numbers");
if (!firstModel) throw new Error("The homepage delivery example is missing");
const home = homePage({ modelLink: `play/#code=${playHash(heroSrc("0.1", false))}`, preview: HERO["10:false"], install: INSTALL, firstModel, esc });

// ---- write -------------------------------------------------------------------------------
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, "assets"), { recursive: true });
const entries = ["home", "play", "tour", "gallery", "docs", "essay"];
const { metafile } = await build({
  absWorkingDir: SITE,
  entryPoints: { styles: "styles.css", ...Object.fromEntries(entries.map(n => [n, `src/pages/${n}.ts`])) },
  outdir: join(DIST, "assets"), entryNames: "[name]-[hash]", loader: { ".css": "copy" }, metafile: true,
  bundle: true, format: "esm", splitting: true, minify: true, sourcemap: false, target: "es2022", logLevel: "warning",
});
const uiAssets = new Map();
for (const [file, { entryPoint }] of Object.entries(metafile.outputs)) {
  if (!entryPoint) continue;
  const name = basename(entryPoint, extname(entryPoint)) + extname(file);
  uiAssets.set(name, `assets/${basename(file)}`);
  // Previously issued HTML still refers to these unversioned paths.
  cpSync(join(SITE, file), join(DIST, "assets", name));
}
function uiAsset(name) {
  const path = uiAssets.get(name);
  if (!path) throw new Error(`Missing browser entry: ${name}`);
  return path;
}
const page = (dir, html) => { mkdirSync(join(DIST, dir), { recursive: true }); writeFileSync(join(DIST, dir, "index.html"), html); };

page("", layout({ root: "./", path: "", canonical: "", title: "Haze · Probabilistic model checking", script: "home",
  description: "Haze is a modeling language for software with uncertain outcomes. Calculate probabilities, check requirements at several possible rates, and inspect a run that breaks a rule.",
  body: home, data: { presets: [firstModel, ...PRESETS.filter(p => p !== firstModel)], hero: HERO } }));
const talkDir = join(SITE, "content", "presentation");
const slides = JSON.parse(read(join(talkDir, "reader.json"))).map((slide, i) =>
  ({ ...slide, image: `slide-${String(i + 1).padStart(2, "0")}.png` }));
const delivery = read(join(talkDir, "delivery.hz"));
const relaxedDelivery = delivery.replace("with prob >= 0.9999", "with prob >= 0.999");
const [verdict] = check(delivery);
const [relaxedVerdict] = check(relaxedDelivery);
if (verdict?.kind !== "claim" || verdict.name !== "delivered" || verdict.accepted !== false)
  throw new Error("The presentation expects its 99.99% delivery requirement to be rejected");
if (relaxedVerdict?.accepted !== true || relaxedVerdict.belief !== verdict.belief || relaxedVerdict.plausibility !== verdict.plausibility)
  throw new Error("The presentation expects the 99.9% requirement to pass with unchanged delivery bounds");
page("presentation", layout({ root: "../", path: "presentation/", canonical: "presentation/",
  title: "Checking reliability before release · Haze presentation", script: "docs",
  image: `presentation/${slides[0].image}`,
  description: "Follow a reliability requirement from a Haze model to a replay test. Read the slides, run the model, and inspect the evidence and proposed pilot.",
  body: `<article class="wrap directory presentation"><header class="page-head"><h1>Checking reliability before release</h1>
    <p>Haze is a modeling language for systems where outcomes are uncertain. A checkout that retries after a timeout can charge a customer twice. These slides show how to calculate that risk, test a fix against code, and evaluate Haze on a change to your own software.</p>
    <nav class="intro-links" aria-label="Presentation resources"><a class="btn primary" href="haze-overview.pdf">Open the slides (PDF)</a>
    <a href="../demo/">Watch the 2:08 demo</a><a href="#run">Run the example</a></nav></header>
    <section aria-labelledby="slide-heading"><h2 id="slide-heading">Read the presentation</h2>
    <p>Choose a slide to see the figure, its explanation, and the supporting material.</p>
    <div class="slide-reader">${slides.map((s, i) => `<details name="haze-slides" id="slide-${i + 1}"${i === 0 ? " open" : ""}>
      <summary><span class="slide-number">${i + 1} / ${slides.length}</span> ${esc(s.title)}</summary>
      <figure><img src="${s.image}" alt="" width="1440" height="810" loading="${i === 0 ? "eager" : "lazy"}" decoding="async">
      <figcaption><p>${esc(s.text)}</p><a href="${esc(s.href)}">${esc(s.action)}</a> · <a href="${s.image}" aria-label="Enlarge slide ${i + 1}">Enlarge slide</a></figcaption></figure>
    </details>`).join("")}</div></section>
    <section id="run"><h2>Run the delivery model</h2><p>The client gets three tries. The loss rate stays fixed for all three, but two values fit the evidence.
    The checker gives a lower delivery bound of <code>${esc(verdict.belief)}</code> and an upper bound of <code>${esc(verdict.plausibility)}</code>.</p>
    <pre class="code" aria-label="Delivery model"><code>${highlightHaze(delivery.trimEnd())}</code></pre>
    <p><a id="presentation-play" href="../play/#code=${playHash(delivery)}">Open this model in the playground</a> · <a href="delivery.hz" download>Download delivery.hz</a></p>
    <p>With the <a href="../docs/installation/">local checker</a>, run <code>haze --json delivery.hz</code>. The original target fails. Change <code>0.9999</code> to <code>0.999</code>, or <a id="presentation-relaxed" href="../play/#code=${playHash(relaxedDelivery)}">open the 99.9% version</a>. The bounds stay the same, and the new target passes.</p></section>
    <p class="doc-meta">Ritabrata Maiti · December 2026 · <a href="haze-overview.tex" download>LaTeX source</a> (compile beside <a href="delivery.hz">delivery.hz</a>) · <a href="reader.json" download>Slide descriptions (JSON)</a></p></article>` }));
for (const name of ["haze-overview.pdf", "haze-overview.tex", "delivery.hz", "reader.json", ...slides.map(s => s.image)])
  cpSync(join(talkDir, name), join(DIST, "presentation", name));
const transcript = read(join(SITE, "content", "demo", "payment-demo.vtt")).trim().split(/\n\n+/).slice(1).map(block => {
  const [timing, ...lines] = block.split("\n");
  if (!timing.includes(" --> ") || !lines.length) throw new Error("Missing timing or text in the payment captions");
  return `<p>${esc(lines.join(" "))}</p>`;
}).join("");
page("demo", layout({ root: "../", path: "demo/", canonical: "demo/", title: "Did I just pay for that ticket twice? · Haze", script: "docs",
  image: "demo/poster.jpg?edition=ticket",
  description: "A ticket checkout times out. Follow the missing request and the missing reply, then use Haze to decide whether it's safe to retry.",
  body: `<article class="wrap directory watch"><header class="page-head"><h1>Did I just pay for that ticket twice?</h1>
    <p>The checkout says your payment timed out. That doesn't tell you whether the ticket office took the money.</p></header>
    <video width="1280" height="720" controls playsinline preload="metadata" poster="poster.jpg?edition=ticket" aria-label="A train ticket checkout times out: checking the retry in Haze">
    <source src="payment-demo.mp4?edition=ticket" type="video/mp4"><track kind="captions" src="payment-demo.vtt?edition=ticket" srclang="en" label="English">
    <a href="payment-demo.mp4">Download the video</a></video>
    <p><a href="../#retry-heading">Try the payment reference</a> · <a href="../play/#code=${playHash(heroSrc("0.05", false))}">Run the 5% loss model</a> · <a href="payment-demo.mp4?edition=ticket" download="haze-ticket-retry.mp4">Download the video</a></p>
    <details class="contents"><summary>Transcript</summary>${transcript}</details>
    <p class="doc-meta"><a href="../presentation/">Read the Haze presentation</a> · <a href="gallery-preview.png">Gallery preview</a> · <a href="haze-gallery.zip" download>Download the four screenshots</a> · <a href="haze-icon.gif">Animated Haze icon</a></p></article>` }));
for (const name of ["payment-demo.mp4", "payment-demo.vtt", "poster.jpg", "haze-icon.gif", "gallery-preview.png", "haze-gallery.zip"])
  cpSync(join(SITE, "content", "demo", name), join(DIST, "demo", name));
page("made-with-haze", layout({ root: "../", path: "made-with-haze/", canonical: "made-with-haze/",
  title: "Made with Haze · Projects and agent tools", script: "docs",
  description: "Use Haze Oracle to forecast events from executable models, or bring the Haze checker into a coding agent, editor workflow, or pull request.",
  body: projectsPage() }));
page("play", layout({ root: "../", path: "play/", canonical: "play/", title: "Playground · Haze", script: "play", wide: true,
  description: "Write and check Haze models in your browser.",
  body: `<div class="lab"><header class="lab-head"><h1>Playground</h1><p>Edit a rule and select <strong>Run</strong>. The check stays in this tab. <a href="../docs/cli/">Run the same file locally</a></p></header>
    <div class="widget" id="playground"><noscript><p>Enable JavaScript to edit and run a model here, or <a href="../docs/installation/">use the CLI</a>.</p></noscript></div></div>`,
  data: { presets: PRESETS } }));
page("tour", layout({ root: "../", path: "tour/", canonical: "tour/", title: "Tour · Haze", script: "tour",
  description: "A short interactive tour of the Haze language.",
  body: `<div class="wrap"><header class="page-head"><h1>Language tour</h1><p>Learn to describe random events, check requirements over time, and turn a failing run into a test. Each of the nine chapters pairs an editable model with the checker's answer.</p></header></div>
  <div class="wrap tour"><nav id="tour-nav" aria-label="Chapters">${TOUR.map((c, i) => `<a href="#${c.id}">${i + 1}. ${esc(c.title)}</a>`).join("")}</nav><div>
    <div id="tour-prose">${TOUR[0].html}</div>
    <div class="widget" id="tour-widget"><noscript><div id="${TOUR[0].id}">${codeBlock("tour-noscript", TOUR[0].code)}</div>
    ${TOUR.slice(1).map(c => `<section id="${c.id}">${c.html}<pre class="code">${esc(c.code)}</pre></section>`).join("")}</noscript></div>
    <div class="tour-foot js-only"><button class="btn" id="tour-prev">Previous chapter</button><span class="muted" id="tour-count"></span><button class="btn" id="tour-next">Next chapter</button></div>
  </div></div>`, data: { chapters: TOUR } }));
page("gallery", layout({ root: "../", path: "gallery/", canonical: "gallery/", title: "Gallery · Haze", script: "gallery",
  description: "Haze examples from software, chip design, security, genetics, finance, law and more.",
  body: `<div class="wrap directory"><header class="page-head"><h1>Example models</h1><p>Open any of the ${GALLERY.length} models to read the source beside its result. To test a different assumption, choose <strong>Edit this model</strong>.</p></header>
    <label class="filter-label js-only" id="gallery-filters">Subject <select id="gallery-field"><option value="">All subjects</option>
    ${fields.map(f => `<option value="${slug(f)}">${esc(f)}</option>`).join("")}</select></label>
    <div id="gallery">${fields.map(f => `<section id="${slug(f)}" data-group="${slug(f)}"><h2>${esc(f)}</h2>${
      GALLERY.filter(e => e.field === f).map(e => `<details class="example" data-id="${e.id}"><summary><strong>${esc(e.title)}</strong><span>${esc(e.desc)}</span></summary>
      <div class="example-body"><p class="example-bar"><a href="../play/#code=${playHash(e.code)}">Edit this model</a>
      <a href="${GITHUB}/blob/main/${e.path}">Source file</a> <a href="${e.id}.txt">Checker output</a>${e.slow ? " This model can take several minutes to run in a browser." : ""}</p>
      <div class="example-cols"><pre class="code">${esc(e.code)}</pre><div class="results" aria-label="Checked results"><p>Recorded output is available as text above.</p></div></div></div></details>`).join("")}</section>`).join("")}</div></div>`,
  data: { examples: GALLERY.map(({id, records}) => ({id, records})) } }));
for (const e of GALLERY) writeFileSync(join(DIST, "gallery", `${e.id}.txt`), e.records.map(r => `${e.path}:${r.line}:${r.column}: ${r.severity}: ${r.message}`).join("\n") + "\n");

const rendered = DOCS.map((d) => ({ ...d, ...renderDoc(read(join(REPO, d.path)), d.path) }));
function docsNav(root, current) {
  return DOC_SECTIONS.map(([section, pages]) => `<div class="docs-section"><h4>${section}</h4>` +
    pages.map(([id, label]) => `<a href="${root}docs/${id}/"${id === current ? ' class="active" aria-current="page"' : ""}>${esc(label)}</a>`).join("") + "</div>").join("") +
    `<div class="docs-section"><h4>Examples</h4><a href="${root}tour/">Language tour</a><a href="${root}play/">Playground</a><a href="${root}gallery/">Model index</a></div>`;
}
for (const [i, d] of rendered.entries()) {
  const root = "../../";
  const prev = rendered[i - 1], next = rendered[i + 1];
  const toc = d.headings.length > 1 ? `<aside class="doc-toc" aria-label="On this page"><h4>On this page</h4>${d.headings.map(([hid, t]) => `<a href="#${hid}">${esc(t)}</a>`).join("")}</aside>` : "<aside class=\"doc-toc\"></aside>";
  const foot = `<nav class="doc-pager" aria-label="Previous and next">
    ${prev ? `<a href="${root}docs/${prev.id}/"><span>Previous</span>${esc(prev.label)}</a>` : "<span></span>"}
    ${next ? `<a class="next" href="${root}docs/${next.id}/"><span>Next</span>${esc(next.label)}</a>` : "<span></span>"}</nav>
    <p class="doc-meta">Haze 0.1 · <a href="${GITHUB}/edit/main/${d.path}">Edit this page on GitHub</a></p>`;
  page(`docs/${d.id}`, layout({ root, path: "docs/", canonical: `docs/${d.id}/`, title: `${d.label} · Haze`, script: "docs", description: d.summary,
    body: `<div class="wrap docs"><nav class="docs-nav" aria-label="Documentation">${docsNav(root, d.id)}</nav>
<article class="prose"><p class="crumb"><a href="../">Manual</a> / ${esc(d.section)}</p><h1>${esc(d.title)}</h1>${d.html.replaceAll("@ROOT@", root)}${foot}</article>${toc}</div>` }));
}
page("docs", layout({ root: "../", path: "docs/", canonical: "docs/", title: "Documentation · Haze", script: "docs",
  description: "Documentation for Haze: installation, a first model, guides, the language reference and how Haze compares with other tools.",
  body: `<div class="wrap directory"><header class="page-head"><h1>Haze manual</h1>
  <p>The manual covers writing a model, stating the requirement, and interpreting the verdict. Start with <a href="first-model/">your first model</a> to build and check a retry policy. For an existing result, <a href="results/">read the bounds or trace the failure</a>.</p></header>
  ${DOC_SECTIONS.map(([section, pages]) => `<section><h2>${section}</h2><dl class="register">${pages.map(([id,label,,summary]) => `<dt><a href="${id}/">${esc(label)}</a></dt><dd>${esc(summary)}</dd>`).join("")}</dl></section>`).join("")}
  </div>` }));

// ---- blog --------------------------------------------------------------------------------
// Each post is site/content/blog/SLUG.md: a front matter block (title, date, author, summary,
// optionally an order for posts on the same day and an image for link previews, given as a path
// under the site root), then the post in Markdown, starting with `# Title`. Images for posts live
// in site/content/blog/images and are served from /blog/images/. A post with `source` instead of
// a Markdown body renders a gallery script. Its comment header supplies the title and summary.
function frontMatter(src, file) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error(`${file}: a blog post must start with a front matter block`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  for (const k of meta.source ? ["date", "author"] : ["title", "date", "author", "summary"])
    if (!meta[k]) throw new Error(`${file}: missing ${k}`);
  return { meta, body: src.slice(m[0].length) };
}
const BLOG_DIR = join(SITE, "content", "blog");
const dayMonthYear = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const POSTS = (existsSync(BLOG_DIR) ? readdirSync(BLOG_DIR).filter((f) => f.endsWith(".md")) : []).map((f) => {
  const { meta, body } = frontMatter(read(join(BLOG_DIR, f)), f);
  const post = { slug: f.replace(/\.md$/, ""), file: `site/content/blog/${f}`, ...meta };
  if (!meta.source) return { ...post, ...renderDoc(body, post.file) };
  const example = GALLERY.find((e) => e.path === meta.source);
  if (!example || body.trim()) throw new Error(`${f}: source must name a gallery file and replace the Markdown body`);
  return { ...post, file: example.path, example, ...readEssay(example.code, example.path) };
}).sort((a, b) => b.date.localeCompare(a.date) || (Number(a.order ?? 0) - Number(b.order ?? 0)));

function runnablePost(p, root, foot) {
  const { code, records, path } = p.example;
  const name = posix.basename(path);
  const inline = p.inline === "true";
  const prose = (s, source) => renderDoc(s, path, source).html.replaceAll("@ROOT@", root)
    .replace(/<p>(<img [^>]+>)\s+([^<]+)<\/p>/g, "<figure>$1<figcaption>$2</figcaption></figure>")
    .replace(/<pre><code class="language-signs">([\s\S]*?)<\/code><\/pre>/g, (_, text) => {
      const signs = readSigns(unescapeHtml(text));
      return `<figure class="sign-example"><div class="sign-matrix" role="group" aria-label="Signed two by two matrix">${
        signs.map((v) => `<span data-value="${v}">${v < 0 ? "−1" : "+1"}</span>`).join("")
      }</div><output aria-live="polite">${signEquation(signs)}</output><figcaption hidden>Select an entry to change its sign.</figcaption></figure>`;
    });
  const sections = p.entries.map((entry) => {
    let body = prose(entry.story, entry.source).replaceAll('href="#workbench"', `href="#workbench" data-edit-line="${entry.line}"`);
    if (inline) {
      const marker = "<!-- run -->";
      if (body.split(marker).length !== 2) throw new Error(`${path}:${entry.line}: expected one inline run marker`);
      const results = records.filter((r) => r.line >= entry.line && r.line <= entry.endLine);
      if (!results.length || results.some((r) => r.severity === "error"))
        throw new Error(`${path}:${entry.line}: inline example did not check: ${results.map((r) => r.message).join("\n")}`);
      const label = esc(entry.title);
      body = body.replace(marker, () => `<div class="essay-cell" data-line="${entry.line}">
<textarea aria-label="Haze code: ${label}" rows="${entry.source.split("\n").length}" spellcheck="false" autocapitalize="off" readonly>${esc(entry.source)}</textarea>
<div class="essay-actions"><button type="button" class="cell-run" hidden>Run this block</button><button type="button" class="cell-stop" hidden>Stop</button>
<button type="button" class="cell-reset" hidden>Reset edits</button><span role="status">Output for the published code</span></div>
<pre class="cell-output" aria-label="Output: ${label}">${esc(blockOutput(results, entry.line))}</pre></div>`);
    }
    return `<section><h2 id="${slug(entry.title)}">${esc(entry.title)}</h2>${body}</section>`;
  }).join("\n");
  const published = records.map((r) => `${name}:${r.line}:${r.column}: ${r.severity}: ${r.message}`).join("\n");
  return `<article class="essay wrap"><header><h1>${esc(p.title)}</h1>
<p class="essay-byline">${esc(p.author)} · <time datetime="${p.date}">${dayMonthYear(p.date)}</time> · <a href="${root}blog/">All articles</a></p></header>
<p>${esc(p.summary)}</p>${sections}
<section id="workbench"><h2>Run the model</h2>${prose(p.usage)}
<div class="essay-actions"><button type="button" id="model-run" hidden>Run in this browser</button>
<button type="button" id="model-stop" hidden>Stop</button>
<a id="model-download" href="${name}" download="${name}">Download ${esc(name)}</a><span role="status" id="model-status"></span></div>
<details><summary>${inline ? "Read the complete source" : "Read or edit the source"}</summary>
<textarea id="model-input" aria-label="Haze source to run" spellcheck="false" autocapitalize="off" wrap="off"${inline ? " readonly" : ""}>${esc(code)}</textarea></details>
<details id="model-console" hidden><summary>Output from your run</summary><pre></pre></details>
<details><summary>Output for the published file</summary><pre>${esc(published)}</pre></details>
<noscript>To run this without JavaScript, download the file and use the Haze command above.</noscript></section>${foot}</article>`;
}

for (const [i, p] of POSTS.entries()) {
  const root = "../../";
  const newer = POSTS[i - 1], older = POSTS[i + 1];
  const foot = `<nav class="doc-pager" aria-label="Older and newer posts">
    ${older ? `<a href="${root}blog/${older.slug}/"><span>Older</span>${esc(older.title)}</a>` : "<span></span>"}
    ${newer ? `<a class="next" href="${root}blog/${newer.slug}/"><span>Newer</span>${esc(newer.title)}</a>` : "<span></span>"}</nav>
    <p class="doc-meta"><a href="${GITHUB}/edit/main/${p.file}">Edit this post on GitHub</a></p>`;
  const attrs = { root, path: "blog/", canonical: `blog/${p.slug}/`, title: `${p.title} · Haze`, description: p.summary, image: p.image };
  if (p.example) {
    page(`blog/${p.slug}`, layout({ ...attrs, script: "essay", body: runnablePost(p, root, foot) }));
    writeFileSync(join(DIST, "blog", p.slug, posix.basename(p.example.path)), p.example.code);
    continue;
  }
  const toc = p.headings.length > 1 ? `<details class="contents"><summary>Sections in this article</summary><ol>${p.headings.map(([hid,t]) => `<li><a href="#${hid}">${esc(t)}</a></li>`).join("")}</ol></details>` : "";
  page(`blog/${p.slug}`, layout({ ...attrs, script: "docs",
    body: `<article class="essay prose wrap"><header><h1>${esc(p.title)}</h1>
<p class="essay-byline">${esc(p.author)} · <time datetime="${p.date}">${dayMonthYear(p.date)}</time> · <a href="${root}blog/">All articles</a></p></header>
${p.html.replaceAll("@ROOT@", root)}${toc}${foot}</article>` }));
}
page("blog", layout({ root: "../", path: "blog/", canonical: "blog/", title: "Blog · Haze", script: "docs",
  description: "Write-ups of bugs found with Haze in open-source libraries, and notes on how the models work.",
  body: `<div class="wrap directory"><header class="page-head"><h1>Articles</h1>
  <p>Modeling notes, experiments and reports from checking published software. <a href="../feed.xml">Subscribe via RSS</a>.</p></header>
  <ol class="post-index">${POSTS.map((p) => `<li><time datetime="${p.date}">${p.date}</time><div><a href="${p.slug}/">${esc(p.title)}</a><p>${esc(p.summary)}</p></div></li>`).join("")}</ol>
  </div>` }));
const xml = (s) => esc(s).replace(/'/g, "&apos;");
writeFileSync(join(DIST, "feed.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Haze blog</title><link>${SITE_URL}blog/</link><description>Modeling notes, experiments and upstream reports from the Haze project.</description>
<language>en</language><atom:link href="${SITE_URL}feed.xml" rel="self" type="application/rss+xml"/>
${POSTS.map((p) => `<item><title>${xml(p.title)}</title><link>${SITE_URL}blog/${p.slug}/</link><guid>${SITE_URL}blog/${p.slug}/</guid><pubDate>${new Date(`${p.date}T12:00:00Z`).toUTCString()}</pubDate><description>${xml(p.summary)}</description></item>`).join("\n")}
</channel></rss>
`);
if (existsSync(join(BLOG_DIR, "images"))) cpSync(join(BLOG_DIR, "images"), join(DIST, "blog", "images"), { recursive: true });
mkdirSync(join(DIST, "images"), { recursive: true });
for (const f of ["icon-dark.svg", "icon-light.svg", "logo-dark.svg", "logo-light.svg", "logo-dark.png", "social-preview.png"]) cpSync(join(REPO, "docs", "images", f), join(DIST, "images", f));
mkdirSync(join(DIST, "engine"), { recursive: true });
for (const f of ["haze.mjs", "haze.wasm"]) cpSync(join(ENGINE, f), join(DIST, "engine", f));
writeFileSync(join(DIST, ".nojekyll"), "");
cpSync(join(SITE, "public", "llms.txt"), join(DIST, "llms.txt"));
// the 404 page is served at any depth, so its links are absolute
writeFileSync(join(DIST, "404.html"), layout({ root: "/", path: "", title: "Page not found · Haze", script: "docs",
  description: "This page doesn't exist.",
  body: `<div class="wrap directory"><header class="page-head"><h1>Page not found</h1><p>This address doesn't point to a Haze page. <a href="/docs/">Browse the manual</a> or <a href="/gallery/">find an example model</a>.</p></header></div>` }));
const pages = ["", "presentation/", "demo/", "play/", "tour/", "gallery/", "made-with-haze/", "docs/", ...DOCS.map((d) => `docs/${d.id}/`), "blog/", ...POSTS.map((p) => `blog/${p.slug}/`)];
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
writeFileSync(join(DIST, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);

await build({
  entryPoints: [join(SITE, "src", "worker.ts")], outfile: join(DIST, "engine", "worker.js"), bundle: true, format: "esm",
  minify: true, target: "es2022", external: ["./haze.mjs"], logLevel: "warning",
});
rmSync(tmp, { recursive: true, force: true });
const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(join(d, e.name)) : readFileSync(join(d, e.name)).length), 0);
console.log(`built site/dist (${(size(DIST) / 1e6).toFixed(1)} MB): ${PRESETS.length} presets, ${TOUR.length} tour chapters, ${GALLERY.length} examples, ${DOCS.length} docs, ${POSTS.length} posts`);

// ---- serve -------------------------------------------------------------------------------
if (process.argv.includes("--serve")) {
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm", ".json": "application/json", ".mp4": "video/mp4", ".vtt": "text/vtt", ".jpg": "image/jpeg", ".gif": "image/gif", ".txt": "text/plain", ".pdf": "application/pdf", ".tex": "text/plain", ".hz": "text/plain" };
  createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let f = join(DIST, p);
    if (existsSync(f) && !extname(f)) f = join(f, "index.html");
    if (!existsSync(f)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" });
    res.end(readFileSync(f));
  }).listen(8080, () => console.log("serving at http://localhost:8080/"));
}
