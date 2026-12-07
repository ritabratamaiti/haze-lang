// The title is the thing to open; the description says what the reader will find.
export const presets = [
  ["retry-bug", "Payment retries", "A request arrives, but its reply never reaches the client. Find the charge that breaks the theorem."],
  ["rough-numbers", "An uncertain loss rate", "Check one delivery target at several possible loss rates."],
  ["forever", "Craps without a roll limit", "The shooter may roll again. The chance of winning is still exactly 244/495."],
  ["tests", "Test cases for a retrying client", "Read each request and reply outcome in the suite, then inspect the probability the tests cover."],
  ["bayes", "Diagnosing a fault", "Compare the possible causes before and after the alert."],
  ["pins", "PIN lockout policies", "Compare lockout limits under a uniform model and under observed PIN frequencies."],
];

export const examples = [
  ["examples/payments_retry.hz", "Software", "Payment retries", "Compare charge counts with and without an idempotency key."],
  ["examples/Gallery/submit_receipt.hz", "Software", "A form with no receipt", "The browser sees the same error whether the server saved the draft or not."],
  ["examples/quorum_replication.hz", "Software", "Quorum replication", "Change the read quorum and check whether it intersects the last write."],
  ["examples/circuit_breaker.hz", "Software", "Circuit breaker", "Measure how long the breaker takes to open and which calls it admits."],
  ["examples/canary_rollout.hz", "Software", "Canary rollout", "Follow a defective build through the stages of a rollout."],
  ["examples/incident_triage.hz", "Operations", "Incident triage", "Use the observed alerts to revise the odds of each cause."],
  ["examples/Conformance/payments/payments.hz", "Testing", "Payment client tests", "Replay the model's delivery and loss decisions against a Python client."],
  ["examples/Tutorial/JobWorker.hz", "Tutorial", "A job worker", "Count attempts and completions as a worker retries a call."],
  ["examples/probability_classics.hz", "Probability", "Probability puzzles", "Check the birthday problem and gambler's ruin against their known answers."],
  ["examples/Gallery/games.hz", "Games", "Craps, tennis and Penney's game", "Work out the odds of winning after a game returns to the same position."],
  ["examples/Gallery/bold_play.hz", "Games", "Doubling $50 at roulette", "Compare one $50 bet with a succession of $1 bets on the same wheel."],
  ["examples/Gallery/permanent_signs.hz", "Probability", "Counting job assignments", "A randomized counter usually returns zero on a fixture with over a million matchings."],
  ["examples/Gallery/security.hz", "Security", "Lockouts and false alarms", "Examine the assumptions behind a lockout limit and the base rate behind an alarm."],
  ["examples/Gallery/production_test.hz", "Electronics test", "Measurement error in production", "A part that passes on a second reading can still be out of specification."],
  ["examples/Gallery/chip_design.hz", "Chip design", "GPU yield", "Estimate yield for an 814 mm² die with and without spare streaming multiprocessors."],
  ["examples/Gallery/reliability.hz", "Reliability", "A three-way voter", "Check whether one failed component can change the vote."],
  ["examples/Gallery/queueing.hz", "Networking", "Packet queues", "Compare occupancy and dropped packets at several possible arrival rates."],
  ["examples/Gallery/genetics.hz", "Genetics", "Genetic drift", "Follow an allele's frequency in a finite population."],
  ["examples/Gallery/epidemic.hz", "Epidemiology", "Household infections", "Compare final household case counts in a Reed–Frost model with and without vaccination."],
  ["examples/Gallery/finance.hz", "Finance", "Option prices and ruin", "Price an option on a binomial tree and check how volatility changes its value."],
  ["examples/Gallery/physics.hz", "Physics", "Decay and diffusion", "Count the remaining particles or the steps a random walk takes to return."],
  ["examples/Gallery/game_physics.hz", "Video games", "Time steps in game physics", "Compare wall collisions, jump heights and energy as the frame interval changes."],
  ["examples/Law/sally_clark.hz", "Law", "R v Clark", "Distinguish the chance of two deaths from the chance of innocence given those deaths."],
];

export const docSections = [
  ["Getting started", [
    ["installation", "Install Haze", "docs/Installation.md", "Get a binary for your machine or build the checker with Lean."],
    ["first-model", "Your first model", "docs/Getting-Started.md", "Describe state and steps, ask for a probability, and turn a requirement into a check."],
    ["results", "Read a result", "docs/Reading-Results.md", "Find the probability, bound or counterexample for each declaration."]]],
  ["Using the checker", [
    ["agents", "Coding agents", "docs/Agent-Quickstart.md", "Have an agent model a requirement and bring back the verdict and the assumptions that produced it."],
    ["fuzzy", "Uncertain parameters", "docs/Fuzzy-Parameters.md", "Specify plausible rates without assigning probabilities to them."],
    ["testing", "Test an implementation", "examples/Conformance/README.md", "Compare a Python payment client with the runs of its model."],
    ["ci", "Continuous integration", "docs/CI.md", "Fail a build on a rejected requirement and keep the JSON diagnostics."]]],
  ["Reference", [
    ["reference", "Language reference", "docs/Language-Reference.md", "Look up a declaration, type, expression, statement or query."],
    ["cli", "Command line and JSON", "docs/Command-Line.md", "Options, exit codes and record fields for scripts."]]],
  ["Design and evidence", [
    ["design", "Design and semantics", "docs/Design.md", "Follow a declaration from source to the kernel and solver."],
    ["comparison", "Comparing model checkers", "docs/Comparison.md", "Compare the questions each tool can express and the meaning of its answers."],
    ["prism", "PRISM and Storm benchmarks", "docs/Benchmarks.md", "Compare Haze's probabilities and expected times with exact-engine reference values on 26 properties."],
    ["faq", "Common questions", "docs/FAQ.md", "Release status, arithmetic, practical size limits and licensing."]]],
];
