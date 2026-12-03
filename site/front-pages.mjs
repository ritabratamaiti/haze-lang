const repo = "https://github.com/ritabratamaiti";

export function homePage({ modelLink, preview, install, presets, esc }) {
  const [num, den = 1] = preview.split("/").map(Number);
  return `<section class="hero"><div class="wrap hero-grid">
<header class="front-intro">
  <picture><source media="(prefers-color-scheme: light)" srcset="images/logo-light.svg"><img class="hero-logo" src="images/logo-dark.svg" alt="Haze"></picture>
  <h1>Is it safe to retry a payment?</h1>
  <p>A checkout times out. Maybe the payment never reached the bank. Maybe the bank charged the card but its reply got lost. The checkout can't tell which happened.</p>
  <p>Haze is a language for checking programs that involve chance. Give it the retry rules and it calculates the risk of a second charge, including cases a test run might miss.</p>
  <nav class="intro-links" aria-label="Getting started"><a class="btn primary" href="demo/">Watch the retry</a><a href="docs/first-model/">Write a first model</a><a href="docs/agents/">Use Haze with an agent</a></nav>
</header>
<section class="experiment hero-card" aria-labelledby="retry-heading"><div class="section-head">
  <h2 id="retry-heading">One payment, up to three attempts</h2>
</div>
  <figure class="payment-flow"><canvas hidden id="hero-canvas" role="img" aria-label="Simulated payments follow the request, reply and retry paths. A pink dot means a repeat charge."></canvas>
    <figcaption class="flow-legend" hidden><span>Each dot is a payment. Pink means it was charged again.</span>
      <button id="hero-motion" type="button" class="text-button">Pause animation</button>
      <div id="flow-sample"></div></figcaption></figure>
  <div class="experiment-result">
    <fieldset id="hero-controls" disabled><legend>Model assumptions</legend>
      <label for="hero-loss">Loss per message <output id="hero-loss-value" for="hero-loss">10%</output></label>
      <input type="range" id="hero-loss" min="1" max="30" value="10" step="1" aria-valuetext="10 percent">
      <label class="switch"><input type="checkbox" id="hero-idem"> Reuse the same payment reference on every try</label>
    </fieldset>
    <div class="readout"><p class="measure-label">Chance of charging the same purchase more than once</p>
      <p id="hero-exact" aria-live="polite"><strong class="exact">${100 * num / den}%</strong> <span>${esc(preview)} exactly</span></p></div>
    <p class="small muted" id="hero-status">Calculated by Haze. Requests and replies can each be lost independently.</p>
    <a id="hero-play" href="${modelLink}">Edit the payment model</a>
    <noscript><p>At 10% loss, reusing the key changes this probability to zero. Enable JavaScript to change the inputs.</p></noscript>
  </div>
</section></div></section>

<div class="wrap front"><section class="front-section trace" aria-labelledby="retry-history">
  <h2 id="retry-history">What the checkout can't see</h2>
  <p>Suppose the first request gets through. The bank takes the money, but its reply never arrives. Here's what happens when the checkout tries again.</p>
  <table><caption>One possible sequence</caption><thead><tr><th>Attempt</th><th>Reply</th><th>Charges so far</th></tr></thead>
    <tbody><tr><th scope="row">1</th><td>Lost</td><td>1</td></tr><tr><th scope="row">2</th><td>Received</td><td id="trace-charges">2</td></tr></tbody></table>
  <p class="trace-note" id="trace-note">The server treats the retry as another payment.</p>
  <button id="sample-run" type="button" class="text-button" hidden>Compare with 1,000 simulated payments</button>
  <output id="hero-sim" class="small"></output>
</section>

<section id="try-it" class="front-section"><div class="section-head"><h2>Run a model</h2><a href="play/">Full playground</a></div>
  <p>Edit the source, then run the checker. The code stays in this browser.</p>
  <div class="widget" id="try"><noscript><pre class="code" id="noscript-code">${esc(presets[0].code)}</pre><p>To run this example without JavaScript, <a href="docs/installation/">install the CLI</a>.</p></noscript></div>
</section>

<section class="front-section"><h2>What changed upstream</h2>
  <p>Two retry libraries shipped fixes after reports that compared Haze models with the released code. The upstream maintainers wrote both fixes.</p>
  <dl class="register">
    <dt><a href="https://github.com/sethvargo/go-retry/releases/tag/v0.6.0">go-retry v0.6.0</a></dt>
    <dd>Four Fibonacci waits used to total 11 seconds, not the documented seven. <a href="https://github.com/sethvargo/go-retry/issues/54">Report #54</a> · <a href="https://github.com/sethvargo/go-retry/pull/55">Merged fix #55</a></dd>
    <dt><a href="https://github.com/Xuanwo/backon/releases/tag/v1.7.0">BackON v1.7.0</a></dt>
    <dd>The wait grew, but its random jitter stayed tied to the minimum delay. <a href="https://github.com/Xuanwo/backon/issues/252">Report #252</a> · <a href="https://github.com/Xuanwo/backon/pull/256">Merged fix #256</a></dd>
  </dl>
  <p><a href="${repo}/haze-lang/tree/main/examples/Found">Models and links for all 17 filed reports</a></p>
</section>

<section class="front-section"><h2>Other questions you can check</h2>
  <dl class="register">
    <dt id="code-rough"><a href="play/?example=rough-numbers">Delivery targets</a></dt><dd>Which possible loss rate makes the target fail?</dd>
    <dt id="code-exact"><a href="play/?example=forever">Unbounded runs</a></dt><dd>A game can go on indefinitely. What are the odds of winning?</dd>
    <dt id="code-tests"><a href="play/?example=tests">Regression tests</a></dt><dd>Which delivery histories do the four most likely tests cover?</dd>
    <dt id="code-cex"><a href="play/?example=retry-bug">Counterexamples</a></dt><dd>At what step does the charge count first exceed one?</dd>
  </dl>
  <p><a href="gallery/">Browse all examples</a>. For an independent check on the arithmetic, see the
  <a href="docs/prism/">26-property comparison with PRISM and Storm</a>: 21 matching fractions and five intervals containing the reference answers.</p>
</section>

<section id="install" class="front-section"><h2>Install the command-line checker</h2>
  <p>Haze 0.1 runs on Linux x86-64, Apple silicon and Windows x86-64. The install scripts verify the release checksums.
  Other platforms can <a href="docs/installation/#building-from-source">build from source</a>.</p>
  <div class="install-tabs" data-tabs role="group" aria-label="Installation method">
    ${install.map(([id, label], i) => `<button class="method ${i ? "" : "active"}" type="button" aria-pressed="${!i}" aria-controls="install-${id}">${label}</button>`).join("")}
  </div>
  ${install.map(([id, label, cmd], i) => `<div class="install-panel" id="install-${id}"${i ? ' data-alternate' : ''}><h3>${label}</h3><pre id="cmd-${id}">${esc(cmd)}</pre><button class="btn copy" data-copy="cmd-${id}">Copy command</button></div>`).join("")}
  <p>The implementation is written in Lean 4. Its kernel rechecks declarations after elaboration.
  <a href="docs/design/">Read the language design</a> or <a href="made-with-haze/">find an integration</a>.</p>
</section></div>`;
}

export function projectsPage() {
  const tools = [
    ["haze-skills", "Haze Skills", "Teach an agent to write a finite model, read the checker output and turn a trace into a test."],
    ["haze-mcp", "Haze MCP", "Pass model text to a local MCP tool. It returns Haze's JSON diagnostics, including rejected claims."],
    ["haze-agent-hooks", "Haze Agent Hooks", "A comment such as <code>haze: models/delivery.hz</code> tells the agent which model to revisit after an edit."],
    ["setup-haze", "Set up Haze", "Install a pinned checker in GitHub Actions. A pull request fails its model check if a requirement no longer holds."],
  ];
  return `<div class="wrap directory"><header class="page-head"><h1>Made with Haze</h1>
  <p>These projects use the released checker. Each installs separately.</p></header>
  <section id="agents"><h2>For coding agents and CI</h2>
  <p>Start with the <a href="../docs/agents/">two-attempt delivery model</a>. The CLI can check it without any integration.</p>
  <dl class="register projects">${tools.map(([slug, name, desc]) => `<dt><a href="${repo}/${slug}">${name}</a></dt><dd>${desc}
  <a class="version" aria-label="${name} release v0.1.0" href="${repo}/${slug}/releases/tag/v0.1.0">v0.1.0</a></dd>`).join("")}</dl></section>
  <section id="oracle"><h2>Oracle: forecasts you can rerun</h2>
  <p>Three reviewers each sign on time 90% of the time. If their schedules are independent, the chance of getting two signatures is 97.2%.
  If they all wait for the same build, it's 90%. The release target is 95%, so Oracle requests the build configuration before choosing between the two answers.</p>
  <p>Oracle also fits Haze programs to data. On 4,376 held-out hours of DC bikeshare demand, its Brier score was 0.03428.
  Logistic regression scored 0.03870; a histogram booster did better at 0.03356. Lower is better.</p>
  <p><a href="${repo}/haze-oracle">Run the release decision</a> · <a href="${repo}/haze-oracle/tree/v0.1.0/examples/bike-demand">Inspect every bikeshare forecast</a> · <a href="${repo}/haze-oracle/releases/tag/v0.1.0">Oracle v0.1.0</a></p></section></div>`;
}
