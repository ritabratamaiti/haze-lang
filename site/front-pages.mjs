import { chargeQuery } from "./src/hero-model.mjs";

const repo = "https://github.com/ritabratamaiti";

export function homePage({ modelLink, preview, install, firstModel, esc }) {
  const [num, den = 1] = preview.split("/").map(Number);
  const startingRisk = `${100 * num / den}%`;
  return `<header class="hero"><div class="wrap front-intro">
  <h1><picture><source media="(prefers-color-scheme: light)" srcset="images/logo-light.svg"><img class="hero-logo" src="images/logo-dark.svg" alt="Haze"></picture>
    A modeling language for uncertainty</h1>
  <p>Describe how a system behaves and the requirement it has to meet. Haze calculates probabilities from those rules. A counterexample shows the sequence of events that breaks a requirement. When a rate is an estimate, Haze checks the same system at each plausible value.</p>
  <nav class="intro-links" aria-label="Getting started"><a class="btn primary" href="play/">Open the playground</a><a href="presentation/">Read the presentation</a><a href="docs/first-model/">Write your first model</a><a href="docs/agents/">Agent guide</a></nav>
</div></header>

<section class="wrap payment-example" aria-labelledby="payment-question">
<div class="payment-intro">
  <h2 id="payment-question">Is it safe to retry a payment?</h2>
  <p>A checkout needs to recover from a timeout without billing the customer twice. The bank sees whether it received the request and took the money. The checkout sees the same timeout whether the request went missing or only the reply did.</p>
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
    <p>The ledger shows how a second charge happens; the probability above tells you how often. In this run both requests reach the bank, but only the second reply reaches the checkout. Reusing the reference changes the last entry.</p>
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
  <p>A lost message is random. The loss rate itself can be uncertain when the available measurements support more than one estimate. Haze keeps each candidate rate fixed while it checks the delivery policy.</p>
  <p>The client below gets three independent tries. At 2% loss per send, delivery succeeds 99.9992% of the time. At 5% loss it succeeds 99.9875% of the time. A 99.99% target sits between those two answers.</p>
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
    ["haze-skills", "Haze Skills", "Project-local instructions for turning a requirement into a model, interpreting its verdict, and replaying a failure against the implementation."],
    ["haze-mcp", "Haze MCP", "Gives a coding agent a tool that runs Haze on your machine. The agent sends model text and gets the checker's diagnostics back."],
    ["haze-agent-hooks", "Haze Agent Hooks", "Connects source files to their models. After an edit, the hook tells the agent which models to recheck."],
    ["setup-haze", "Set up Haze", "Runs model checks on pull requests. The action installs the checker version you select and fails the step when a requirement is rejected."],
  ];
  return `<div class="wrap directory"><header class="page-head"><h1>Made with Haze</h1>
  <p>Haze programs describe a system once so people and tools can run the same check. Use <a href="#agents">the development tools</a> to keep a model with the code it describes, or <a href="#oracle">Haze Oracle</a> to forecast an event and find out which assumptions drive the decision.</p></header>
  <section id="agents"><h2>For coding agents and CI</h2>
  <p>An agent can run Haze while it edits code, and CI can check the same file before a merge. The <a href="../docs/agents/">agent guide</a> walks through a complete check. Choose the tool for the part you want to automate.</p>
  <dl class="register projects">${tools.map(([slug, name, desc]) => `<dt><a href="${repo}/${slug}">${name}</a></dt><dd>${desc}
  <a class="version" aria-label="${name} release v0.1.0" href="${repo}/${slug}/releases/tag/v0.1.0">v0.1.0</a></dd>`).join("")}</dl></section>
  <section id="oracle"><h2>Haze Oracle</h2>
  <p>Oracle is a forecasting system for decisions that depend on uncertain events. Give it a question, a deadline, and the evidence available so far. It runs competing explanations as Haze programs and reports which ones meet your decision threshold. For recurring events it can learn a predictor from past outcomes.</p>
  <h3>Find out which assumption changes a decision</h3>
  <p>In the <a href="${repo}/haze-oracle#run-the-release-decision">release example</a>, a manager needs two of three signatures by Friday. Each reviewer signs on time 90% of the time. Independent schedules give a 97.2% chance of getting the approvals. If all three sign together exactly when one shared build finishes on time, the chance is 90%. The 95% target falls between them, so Oracle requests the build configuration.</p>
  <h3>Score forecasts against outcomes</h3>
  <p>The <a href="${repo}/haze-oracle/tree/main/examples/bike-demand">bikeshare case</a> predicts whether DC will record at least 200 rentals in the coming hour. On 4,376 held-out historical hours, Haze scored 0.03428 on Brier loss, compared with 0.03870 for logistic regression and 0.03356 for histogram boosting. Lower scores mean the probabilities were closer to the outcomes.</p>
  <p><a href="${repo}/haze-oracle">Use Oracle</a> · <a href="${repo}/haze-oracle/releases/tag/v0.1.0">Download v0.1.0</a></p></section></div>`;
}
