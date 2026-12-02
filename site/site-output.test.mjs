import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { examples } from "./catalog.mjs";
import { heroModel } from "./src/hero-model.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const source = hash => inflateRawSync(Buffer.from(hash, "base64url")).toString();

test("the initial payment readout opens the actual model that produced it", () => {
  const html = read("./dist/index.html");
  const hash = html.match(/id="hero-play" href="play\/#code=z([^"]+)"/)[1];
  assert.equal(source(hash), heroModel("0.1", false));
  const data = JSON.parse(html.match(/id="page-data">(.*?)<\/script>/s)[1]);
  assert.equal(data.hero["10:false"], "243/2500");
  assert.equal(data.hero["10:true"], "0");
  assert.match(html, /id="hero-exact"[^>]*><strong[^>]*>9\.72%<\/strong>/);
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

test("the walkthrough's media and accessible text travel with the site", () => {
  const html = read("./dist/demo/index.html");
  assert.match(html, /<video[^>]*controls[^>]*>/);
  assert.doesNotMatch(html, /\bautoplay\b/);
  for (const file of ["payment-demo.mp4", "payment-demo.vtt", "poster.jpg", "haze-icon.gif"])
    assert.ok(readdirSync(new URL("./dist/demo/", import.meta.url)).includes(file));
  assert.match(read("./dist/demo/payment-demo.vtt"), /^WEBVTT/);
  assert.match(html, /243\/2500/);
});
