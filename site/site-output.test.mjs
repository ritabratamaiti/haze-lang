import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { examples } from "./catalog.mjs";
import { heroModel, samplePayment } from "./src/hero-model.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const source = hash => inflateRawSync(Buffer.from(hash, "base64url")).toString();

test("returning visitors get versioned styles and scripts on every page", () => {
  const dist = new URL("./dist/", import.meta.url);
  const checked = new Set();
  for (const path of readdirSync(dist, { recursive: true }).filter(p => p.endsWith(".html"))) {
    const page = path.replaceAll("\\", "/");
    const html = read(`./dist/${page}`);
    for (const tag of [/<link rel="stylesheet" href="([^"]+)">/, /<script type="module" src="([^"]+)">/]) {
      const [, href] = html.match(tag);
      const { pathname } = new URL(href, `https://haze.test/${page}`);
      const match = pathname.match(/^\/assets\/([a-z]+)-[A-Z0-9]+(\.(?:css|js))$/);
      assert.ok(match, `${page} uses an unversioned or misplaced UI asset: ${href}`);
      if (checked.has(pathname)) continue;
      checked.add(pathname);
      const [, name, ext] = match;
      assert.deepEqual(readFileSync(new URL(pathname.slice(1), dist)),
        readFileSync(new URL(`assets/${name}${ext}`, dist)), `old HTML still needs ${name}${ext}`);
    }
  }
});

test("the homepage introduces Haze before the payment example", () => {
  const html = read("./dist/index.html");
  const [, intro, example] = html.match(/<main\b[^>]*>\s*<header\b[^>]*>([\s\S]*?)<\/header>\s*<section\b[^>]*aria-labelledby="payment-question"[^>]*>([\s\S]*?)<\/section>/);
  assert.match(intro, /<h1>[\s\S]*?Haze[\s\S]*?<\/h1>/);
  assert.doesNotMatch(intro, /payment|checkout|hero-canvas/i);
  assert.match(example, /<h2 id="payment-question">/);
  assert.match(example, /id="hero-canvas"/);
  assert.match(example, /id="hero-controls"/);
});

test("the initial payment readout opens the actual model that produced it", () => {
  const html = read("./dist/index.html");
  const hash = html.match(/id="hero-play" href="play\/#code=z([^"]+)"/)[1];
  assert.ok(html.includes(`data-payment-source href="play/#code=z${hash}"`));
  const model = source(hash);
  assert.equal(model, heroModel("0.1", false));
  const question = html.match(/id="hero-query">([^<]+)<\/code>/)[1].replaceAll("&gt;", ">");
  assert.equal(question, model.trimEnd().split("\n").at(-1));
  const data = JSON.parse(html.match(/id="page-data">(.*?)<\/script>/s)[1]);
  assert.equal(data.hero["10:false"], "243/2500");
  assert.equal(data.hero["10:true"], "0");
  assert.match(html, /id="hero-exact"[^>]*><strong[^>]*>9\.72%<\/strong>/);
});

test("the README, initial editor and no-JS example give the reader the same delivery model", () => {
  const html = read("./dist/index.html");
  const { presets: [initial] } = JSON.parse(html.match(/id="page-data">(.*?)<\/script>/s)[1]);
  const canonical = read("./content/presets/rough-numbers.hz").trimEnd();
  assert.equal(initial.code.trimEnd(), canonical);
  const fallback = html.match(/id="noscript-code">([\s\S]*?)<\/pre>/)[1].replaceAll("&gt;", ">").replaceAll("&quot;", '"');
  assert.equal(fallback.trimEnd(), canonical);
  assert.ok(html.includes(`href="play/?example=${initial.id}">Open the delivery model`));
  const snippet = read("../README.md").match(/```haze\n([\s\S]*?)\n```/)[1];
  const statements = text => text.split("\n").map(line => line.trim()).filter(line => line && !line.startsWith("--"));
  assert.deepEqual(statements(snippet), statements(canonical));
  assert.equal(initial.records.find(r => r.kind === "claim" && r.name === "delivered").accepted, false);
});

test("the paths that turn pink have the probability the checker reports", () => {
  const { hero } = JSON.parse(read("./dist/index.html").match(/id="page-data">(.*?)<\/script>/s)[1]);
  // Up to six independent message draws. Unused draws sum out when the payment finishes early.
  for (const pct of [5, 10]) for (const keyed of [false, true]) {
    let repeatMass = 0;
    for (let bits = 0; bits < 64; bits++) {
      const lost = Array.from({ length: 6 }, (_, i) => Boolean(bits & (1 << i)));
      let i = 0;
      const { steps, secondChargeAt } = samplePayment(pct / 100, keyed, () => {
        assert.ok(i < lost.length);
        return lost[i++] ? 0 : .99;
      });
      if (secondChargeAt < 0) continue;
      assert.equal(steps[secondChargeAt], "bank");
      assert.equal(steps.slice(0, secondChargeAt).filter(s => s === "bank").length, 1);
      repeatMass += lost.reduce((mass, miss) => mass * (miss ? pct : 100 - pct), 1);
    }
    const [n, d = 1] = hero[`${pct}:${keyed}`].split("/").map(Number);
    assert.equal(BigInt(repeatMass) * BigInt(d), BigInt(n) * 100n ** 6n);
  }
});

test("every gallery entry has its source and checker output without hydration", () => {
  const html = read("./dist/gallery/index.html");
  const sections = [...html.matchAll(/<details class="example" data-id="([^"]+)">(.*?)<\/details>/gs)];
  assert.equal(sections.length, examples.length);
  for (const [path] of examples) {
    const [, id, body] = sections.find(([, , section]) => section.includes(`/blob/main/${path}"`));
    const code = body.match(/href="\.\.\/play\/#code=z([^"]+)"/)[1];
    assert.equal(source(code).replaceAll("\r\n", "\n"), read(`../${path}`));
    assert.ok(body.includes(`href="${id}.txt"`));
    assert.ok(read(`./dist/gallery/${id}.txt`).includes(`${path}:`));
  }
});

test("the film's media and accessible text travel with the site", () => {
  const html = read("./dist/demo/index.html");
  assert.match(html, /<video[^>]*controls[^>]*>/);
  assert.doesNotMatch(html, /\bautoplay\b/);
  for (const file of ["payment-demo.mp4", "payment-demo.vtt", "poster.jpg", "haze-icon.gif"])
    assert.ok(readdirSync(new URL("./dist/demo/", import.meta.url)).includes(file));
  const vtt = read("./dist/demo/payment-demo.vtt");
  assert.match(vtt, /^WEBVTT/);
  const cues = vtt.trim().split(/\n\n+/).slice(1).map(cue => cue.split("\n").slice(1).join(" "));
  const transcript = html.match(/<summary>Transcript<\/summary>(.*?)<\/details>/s)[1];
  assert.deepEqual([...transcript.matchAll(/<p>(.*?)<\/p>/g)].map(m => m[1].replaceAll("&#39;", "'")), cues);
});

test("the public slide reader ships each slide with text and the same model as the PDF listing", () => {
  const html = read("./dist/presentation/index.html");
  assert.match(read("./dist/index.html"), /href="presentation\/"/);
  assert.match(read("./dist/demo/index.html"), /href="\.\.\/presentation\/"/);
  assert.match(read("./dist/sitemap.xml"), /<loc>https:\/\/haze-lang\.pages\.dev\/presentation\/<\/loc>/);
  assert.match(html, /href="\.\.\/demo\/"/);
  const slides = JSON.parse(read("./dist/presentation/reader.json"));
  assert.deepEqual(slides, JSON.parse(read("./content/presentation/reader.json")));
  const panels = [...html.matchAll(/<details name="haze-slides"[^>]*>[\s\S]*?<img src="([^"]+)"[\s\S]*?<figcaption><p>(.*?)<\/p>[\s\S]*?<\/details>/g)];
  assert.equal(panels.length, slides.length);
  panels.forEach(([, image, caption], i) => {
    assert.equal(caption.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&"), slides[i].text);
    const png = readFileSync(new URL(`./dist/presentation/${image}`, import.meta.url));
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1440, 810]);
  });
  const model = read("./dist/presentation/delivery.hz");
  const hash = html.match(/id="presentation-play" href="\.\.\/play\/#code=z([^"]+)"/)[1];
  assert.equal(source(hash), model);
  const relaxed = html.match(/id="presentation-relaxed" href="\.\.\/play\/#code=z([^"]+)"/)[1];
  assert.notEqual(relaxed, hash);
  assert.equal(source(relaxed), model.replace("with prob >= 0.9999", "with prob >= 0.999"));
  assert.ok(read("./dist/presentation/haze-overview.tex").includes("\\lstinputlisting{delivery.hz}"));
  const pdf = readFileSync(new URL("./dist/presentation/haze-overview.pdf", import.meta.url));
  assert.equal(pdf.toString("ascii", 0, 5), "%PDF-");
  assert.deepEqual(pdf, readFileSync(new URL("./content/presentation/haze-overview.pdf", import.meta.url)));
});

test("the film opens its final example with five percent loss and no key", () => {
  const html = read("./dist/demo/index.html");
  const hash = html.match(/href="\.\.\/play\/#code=z([^"]+)">Run the 5% loss model/)[1];
  assert.equal(source(hash), heroModel("0.05", false));
  const home = read("./dist/index.html");
  const { hero } = JSON.parse(home.match(/id="page-data">(.*?)<\/script>/s)[1]);
  assert.equal(hero["5:false"], "3971/80000");
});

test("the published MP4 contains both a picture and a soundtrack", () => {
  const mp4 = readFileSync(new URL("./dist/demo/payment-demo.mp4", import.meta.url));
  function boxes(bytes, type) {
    const matches = [];
    for (let pos = 0; pos < bytes.length;) {
      const short = bytes.readUInt32BE(pos);
      const header = short === 1 ? 16 : 8;
      const size = short === 1 ? Number(bytes.readBigUInt64BE(pos + 8)) : short || bytes.length - pos;
      assert.ok(size >= header && pos + size <= bytes.length, "invalid MP4 box");
      if (bytes.toString("ascii", pos + 4, pos + 8) === type)
        matches.push(bytes.subarray(pos + header, pos + size));
      pos += size;
    }
    return matches;
  }
  const handlers = ["moov", "trak", "mdia", "hdlr"]
    .reduce((parents, type) => parents.flatMap(parent => boxes(parent, type)), [mp4])
    .map(handler => handler.toString("ascii", 8, 12));
  assert.ok(handlers.includes("vide"), "the screen recording is missing");
  assert.ok(handlers.includes("soun"), "the narration track is missing");
});
