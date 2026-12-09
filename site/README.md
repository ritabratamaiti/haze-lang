# The Haze website

A static site with a landing page, a playground, a tour, the gallery and the docs. The playground
runs Haze in the browser through the WebAssembly build in [`../wasm`](../wasm/README.md).

```sh
python ../wasm/build.py          # from the repository root, after lake build
npm ci
node build.mjs --serve           # builds dist/ and serves it on http://localhost:8080
```

- `build.mjs` checks every preset, tour chapter and gallery example ahead of time and writes the
  pages. `catalog.mjs` contains index titles and descriptions; `front-pages.mjs` contains the home
  experiment and project directory. The gallery exposes plain-text checker output without JavaScript.
- The docs pages are the Markdown files in `../docs` (and the conformance README), rendered by
  `build.mjs`. `DOC_SECTIONS` in `build.mjs` sets their order in the sidebar, their URLs and the
  one-line summaries. Haze code blocks that check without errors get an *Open in the playground*
  link.
- `content/presets/*.hz` are the playground's examples, and `content/tour.md` is the tour: one
  `##` chapter each, with prose and a `haze` code block.
- A blog entry can point to a gallery `.hz` file with `source:` in its front matter. In the
  script, a column-zero `/-` block with a Markdown `#` title contains the introduction. Each
  `##` block starts a section of the article. Its prose can quote short `haze` excerpts; the build
  checks each against the executable lines following the block. The editor, download and recorded
  output use the full script. See `content/blog/bold-play.md`.
- `src/` is the browser code: the editor, engine worker, results, share links and the
  payment experiment. A dot follows one sampled payment. The probability readout comes from the checker,
  not the animation. The ledger shows one run beside the live `#prob` question. The diagram starts paused
  for reduced motion; the trace and initial result also work without JavaScript. The delivery editor below
  the ledger opens `rough-numbers.hz`, the same complete example printed in the repository README.
- `content/demo/` holds the ticket checkout walkthrough, its poster, English captions and the animated Haze icon.
  The walkthrough contrasts two timeouts before checking a retry with and without a stable payment reference.
  `/demo/` links to the executable 5% loss example and includes a transcript and MP4 download. `npm run test:pages`
  checks the playable model link and the MP4's video and audio tracks after a build.
- `/presentation/` serves the public Beamer deck as a PDF and as a plugin-free slide reader.
  Edit `content/presentation/haze-overview.tex` and the reflowable descriptions in `reader.json`.
  The slide listing and playground link both use `delivery.hz`. From that directory run
  `python render.py` with pdfLaTeX, PyMuPDF and Pillow to regenerate the PDF and PNGs. Commit those
  assets so ordinary site builds need no TeX installation.

The site uses relative links only, so it works at any path. The Website workflow deploys it to
Cloudflare Pages at https://haze-lang.pages.dev/; see [Releasing](../docs/Releasing.md#the-website).

## Editing a page

Introduce the tool before the worked example: who uses it, what they give it, and what they
get back. An example should answer a question the introduction has made worth asking.
State the outcome directly. Put an assumption next to the result it changes, a runtime
limit next to the operation, and a detailed trust boundary in the reference. Avoid generic
disclaimers. Use the actual checker text, versions and links to upstream decisions; distinguish a
model's probability from a measurement. A button label should say what changes when it is
pressed. Don't repeat an introduction as an eyebrow, headline, summary and first paragraph.

Use the experiment layout for an input that changes an answer, a list for a directory, and
a reading column for an article. Do not give each paragraph a card. Keep results legible in
light and dark themes and at 320 CSS pixels. Index entries and recorded outputs should be
usable before JavaScript loads.

Useful references: [GOV.UK on interface writing](https://www.gov.uk/service-manual/design/writing-for-user-interfaces),
[Google's developer tone guide](https://developers.google.com/style/tone),
[NN/g on scanning and promotional copy](https://www.nngroup.com/articles/how-users-read-on-the-web/),
and [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
These are usability criteria, not tests of who wrote a page.
