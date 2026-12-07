import { chargeQuery } from "./src/hero-model.mjs";

const repo = "https://github.com/ritabratamaiti";

export function homePage({ modelLink, preview, install, firstModel, esc }) {
  const [num, den = 1] = preview.split("/").map(Number);
  const startingRisk = `${100 * num / den}%`;
  return `<header class="hero"><div class="wrap front-intro">
  <h1><picture><source media="(prefers-color-scheme: light)" srcset="images/logo-light.svg"><img class="hero-logo" src="images/logo-dark.svg" alt="Haze"></picture>
    A modeling language for uncertainty</h1>
  <p>Write the rules a system follows, including which events happen by chance. Haze calculates the probability of an outcome and can show a run that breaks a requirement. If a rate is only an estimate, you can check several plausible values.</p>
  <nav class="intro-links" aria-label="Getting started"><a class="btn primary" href="play/">Open the playground</a><a href="docs/first-model/">Write your first model</a><a href="docs/agents/">Agent guide</a></nav>
</div></header>

<section class="wrap payment-example" aria-labelledby="payment-question">
<div class="payment-intro">
  <h2 id="payment-question">Is it safe to retry a payment?</h2>
  <p>The request might never have reached the bank. Or the bank might have charged the card and lost the reply. Both look like a timeout to the checkout.</p>
  <p>In the starting model, up to three attempts with 10% independent message loss give a <strong>${startingRisk}</strong> chance of a repeat charge. Try reusing the purchase reference.</p>
  <nav class="intro-links" aria-label="Payment example"><a class="btn primary" data-payment-source href="${modelLink}">Open the model</a><a href="demo/">Watch the retry</a></nav>
</div>
<section class="experiment hero-card" aria-labelledby="retry-heading"><div class="section-head">
  <h3 id="retry-heading">One payment, up to three attempts</h3>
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
      <p id="hero-exact" aria-live="polite"><strong class="exact">${startingRisk}</strong> <span>${esc(preview)} exactly</span></p></div>
    <p class="small muted" id="hero-status">Calculated by Haze. Requests and replies can each be lost independently.</p>
    <a id="hero-play" href="${modelLink}">Edit the payment model</a>
    <noscript><p>At 10% loss, reusing the key changes this probability to zero. Enable JavaScript to change the inputs.</p></noscript>
  </div>
</section></section>

<div class="wrap front"><section class="front-section case-spread" aria-labelledby="retry-history">
  <div><h2 id="retry-history">Read the bank's ledger</h2>
    <p>Follow one payment. Both requests reach the bank, but only the second reply reaches the checkout. The reference switch changes the last entry in the ledger.</p>
    <figure class="property-line"><figcaption>The question Haze checks across all runs</figcaption>
      <pre><code id="hero-query">${esc(chargeQuery(false))}</code></pre></figure>
  </div>
  <div class="trace">
    <table><caption>One possible payment history</caption><thead><tr><th scope="col">Attempt</th><th scope="col">Reply</th><th scope="col">Charges so far</th></tr></thead>
      <tbody><tr><th scope="row">1</th><td>Lost</td><td>1</td></tr><tr><th scope="row">2</th><td>Received</td><td id="trace-charges">2</td></tr></tbody></table>
    <p class="trace-note" id="trace-note">The server treats the retry as another payment.</p>
    <button id="sample-run" type="button" class="text-button" hidden>Compare with 1,000 simulated payments</button>
    <output id="hero-sim" class="small"></output>
  </div>
</section>

<section id="try-it" class="front-section"><div class="section-head"><h2>What if you don't know the loss rate?</h2><a href="play/?example=${firstModel.id}">Open the delivery model</a></div>
  <p>A client gets three independent tries to deliver a message. At 2% loss per send, delivery succeeds 99.9992% of the time. At 5% loss it succeeds 99.9875% of the time. A 99.99% target sits between those two answers.</p>
  <p>In the starting model, <code>param loss</code> lists the rates and the support for each estimate. The checker rejects the target. Change <code>0.9999</code> to <code>0.999</code> in the claim and select <strong>Run</strong>.</p>
  <div class="widget" id="try"><noscript><pre class="code" id="noscript-code">${esc(firstModel.code)}</pre><p>Save the source as <code>delivery.hz</code> and run <code>haze delivery.hz</code> with the <a href="docs/installation/">local checker</a>.</p></noscript></div>
</section>

<section id="evidence" class="front-section case-spread evidence" aria-labelledby="evidence-heading">
  <div><h2 id="evidence-heading">Checking the answers</h2>
    <p>We compared answers for 26 properties on 13 PRISM models, from a die roll to a leader election. Haze 0.1.0 matched the reference fraction for 21. Its other five answers were certified intervals containing the reference value.</p>
    <p><a href="docs/prism/">Results and commands for PRISM 4.11 and Storm 2.0.0</a></p>
  </div>
  <div class="upstream-notes"><h3>What changed in released code</h3>
    <p><a href="https://github.com/sethvargo/go-retry/issues/54">go-retry #54</a>. Four Fibonacci waits totaled 11 seconds instead of seven. The maintainer <a href="https://github.com/sethvargo/go-retry/pull/55">fixed the sequence</a> in <a href="https://github.com/sethvargo/go-retry/releases/tag/v0.6.0">v0.6.0</a>.</p>
    <p><a href="https://github.com/Xuanwo/backon/issues/252">BackON #252</a>. The wait grew, but its jitter stayed tied to the minimum delay. The maintainer <a href="https://github.com/Xuanwo/backon/pull/256">changed the jitter calculation</a> in <a href="https://github.com/Xuanwo/backon/releases/tag/v1.7.0">v1.7.0</a>.</p>
    <a href="${repo}/haze-lang/tree/main/examples/Found">See the models behind all 17 reports</a>
  </div>
</section>

<section class="front-section"><h2>Other questions you can check</h2>
  <dl class="register">
    <dt id="code-rough"><a href="play/?example=rough-numbers">Delivery targets</a></dt><dd>Which possible loss rate makes the target fail?</dd>
    <dt id="code-exact"><a href="play/?example=forever">Unbounded runs</a></dt><dd>A game can go on indefinitely. What are the odds of winning?</dd>
    <dt id="code-tests"><a href="play/?example=tests">Regression tests</a></dt><dd>Which delivery histories do the four most likely tests cover?</dd>
    <dt id="code-cex"><a href="play/?example=retry-bug">Counterexamples</a></dt><dd>At what step does the charge count first exceed one?</dd>
  </dl>
  <p><a href="docs/first-model/">Write a model from scratch</a> or <a href="gallery/">browse the source and output for every example</a>.</p>
</section>

<section id="install" class="front-section"><h2>Install the command-line checker</h2>
  <p>Use a release binary on x86-64 Linux, Apple silicon macOS, or x86-64 Windows. The installer checks the download against the release checksum. On another platform, <a href="docs/installation/#building-from-source">build from source</a>.</p>
  <div class="install-tabs" data-tabs role="group" aria-label="Installation method">
    ${install.map(([id, label], i) => `<button class="method ${i ? "" : "active"}" type="button" aria-pressed="${!i}" aria-controls="install-${id}">${label}</button>`).join("")}
  </div>
  ${install.map(([id, label, cmd], i) => `<div class="install-panel" id="install-${id}"${i ? ' data-alternate' : ''}><h3>${label}</h3><pre id="cmd-${id}">${esc(cmd)}</pre><button class="btn copy" data-copy="cmd-${id}">Copy command</button></div>`).join("")}
  <p>Run <code>haze --json model.hz</code> to pass each diagnostic to a script or agent. <a href="made-with-haze/">Find the agent and CI integrations</a>.
  For the Lean 4 implementation and the kernel's checks, see <a href="docs/design/">language design</a>.</p>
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
  <p>The same <code>.hz</code> file can run in a terminal, in an agent session, or on a pull request. These projects supply the tools around the checker; each has its own release.</p></header>
  <section id="agents"><h2>For coding agents and CI</h2>
  <p>Start with the <a href="../docs/agents/">two-attempt delivery model</a>. A second independent attempt brings delivery up to 99%; a retry on the same failed connection doesn't. Your agent can run that check with the CLI alone.</p>
  <dl class="register projects">${tools.map(([slug, name, desc]) => `<dt><a href="${repo}/${slug}">${name}</a></dt><dd>${desc}
  <a class="version" aria-label="${name} release v0.1.0" href="${repo}/${slug}/releases/tag/v0.1.0">v0.1.0</a></dd>`).join("")}</dl></section>
  <section id="oracle"><h2>Oracle: forecasts you can rerun</h2>
  <p>Three reviewers each sign on time 90% of the time. If their schedules are independent, the chance of getting two signatures is 97.2%.
  If they all wait for the same build, it's 90%. The release target is 95%, so Oracle requests the build configuration before choosing between the two answers.</p>
  <p>Oracle also fits Haze programs to data. On 4,376 held-out hours of DC bikeshare demand, its Brier score was 0.03428.
  Logistic regression scored 0.03870; a histogram booster did better at 0.03356. Lower is better.</p>
  <p><a href="${repo}/haze-oracle">Run the release decision</a> · <a href="${repo}/haze-oracle/tree/v0.1.0/examples/bike-demand">Inspect every bikeshare forecast</a> · <a href="${repo}/haze-oracle/releases/tag/v0.1.0">Oracle v0.1.0</a></p></section></div>`;
}
