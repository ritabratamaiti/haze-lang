# Your first model

A Haze model records the state of a system and the rules for taking its next step. A query
asks what those steps lead to; a requirement tells the checker which outcomes are acceptable.

In this tutorial you'll model a client that stops after its first successful call or its
third attempt. Each call fails independently with probability 0.1. You'll calculate how
often the client gives up and check that it stays within its retry limit.

To run the model, [install Haze](Installation.md) or paste the code into the
[playground](https://haze-lang.pages.dev/play/).

## A system

Save this as `client.hz`:

```haze
system Client {
  var attempts : Num := 0
  var ok : Bool := false
  step {
    if not ok and attempts < 3 {
      attempts := attempts + 1
      ok := flip(0.9)
    }
  }
}

#prob Client |= eventually[3] ok
#eval Client |= after[3] attempts
```

At step 0, `attempts` is 0 and `ok` is false. Each time the `step` block runs, the client can
make one attempt. `flip(0.9)` gives it a fresh 90% chance of success. After success or a third
failure, the condition is false and later steps leave the state unchanged.

The `#prob` query asks whether `ok` becomes true by step 3 of `Client` and with what
probability. The `#eval` query asks for the distribution of `attempts` at step 3.

Run it:

```sh
haze client.hz
```

```
client.hz:12:1: info: #prob Client |= eventually[3] ok
  probability 0.999
client.hz:13:1: info: #eval Client |= after[3] attempts
  1  ↦ 0.9
  2  ↦ 0.09
  3  ↦ 0.01
```

The file, line, and column identify each query. The only way to give up is to lose all three
attempts: 0.1³ = 0.001. That leaves a success probability of 0.999. Haze adds the probabilities
of the modeled outcomes; it doesn't sample runs.

The second result counts attempts rather than successes. The client makes one attempt 90% of
the time, two attempts 9% of the time, and three attempts 1% of the time. That last group
includes both a success on the third attempt and a third failure.

## Claims and theorems

To make the checker enforce a requirement rather than just report a number, add these lines
to `client.hz`:

```haze
claim usually_succeeds : Client |= eventually[3] ok with prob >= 0.999
theorem at_most_three : Client |= always[5] attempts <= 3
theorem always_succeeds : Client |= eventually[3] ok
```

The claim requires at least 0.999 probability of success. The two theorems require certainty:
the first checks the attempt count at steps 0 through 5, and the second checks for success by
step 3. Run the file again:

```
client.hz:15:1: info: claim usually_succeeds
  probability 0.999 · graded
  grade prob · 1 parameter assignment(s) · ≤1 states/step
  bound holds: belief ≥ 0.999
client.hz:16:1: info: theorem at_most_three
  probability 1 · holds with certainty
  grade prob · 1 parameter assignment(s) · ≤4 states/step
  theorem accepted
client.hz:17:1: error: theorem always_succeeds
  probability 0.999 · graded
  grade prob · 1 parameter assignment(s) · ≤1 states/step
  theorem rejected: belief is 0.999, not 1
  counterexample at step 3 (path mass 0.001, never reached on this path):
    state: attempts = 3, ok = false
```

`usually_succeeds` meets its bound exactly. `at_most_three` holds on every run through the
five steps it checks. `always_succeeds` fails: the counterexample has `attempts = 3` and
`ok = false` at step 3. “Never reached on this path” means none of those attempts succeeded.
The run has probability 0.001, enough to rule out certainty.

The rejected theorem gives `haze` exit status 1 even though the other two declarations pass.
A CI job can use that status to fail the build. See [Reading results](Reading-Results.md)
for the `grade` and `states/step` lines.

## A rate you only roughly know

Suppose 10% is your best estimate of the failure rate, 5% fits the available evidence, and
20% has less support but remains possible. Save this version as `client_rough.hz`. It keeps
the same retry policy and changes the delivery target to 99%:

```haze
param fail : Num ~= {0.05: 0.5, 0.1: 1, 0.2: 0.3}

system Client {
  var attempts : Num := 0
  var ok : Bool := false
  step {
    if not ok and attempts < 3 {
      attempts := attempts + 1
      ok := not flip(fail)
    }
  }
}

claim usually_succeeds : Client |= eventually[3] ok with prob >= 0.99
```

Each pair in `fail` gives a candidate rate and its *possibility*, from 0 to 1. At least one
candidate must have possibility 1. The possibilities needn't sum to 1: the client doesn't
draw a rate for each attempt. Haze checks the same three attempts at each fixed rate.

```
client_rough.hz:14:1: info: claim usually_succeeds
  belief 0.9969 · plausibility 0.999438 (=15991/16000) · graded
  grade prob+fuzzy · 3 parameter assignment(s) · ≤1 states/step
  bound holds: belief ≥ 0.99
  by fuzzy parameter (π = possibility):
    fail = 0.05  π 0.5     0.999875
    fail = 0.1   π 1       0.999
    fail = 0.2   π 0.3     0.992
```

Read across the last row: if `fail` is 0.2, the success probability is 0.992. The `π 0.3`
beside it rates the support for that estimate. Haze combines the three rows into a lower bound
(*belief*) of 0.9969 and an upper bound (*plausibility*) of about 0.999438. `with prob >=`
uses the belief. Since 0.9969 exceeds 0.99, the claim passes. [Fuzzy parameters](Fuzzy-Parameters.md)
shows the calculation and how to choose possibilities.

## Tests from the model

To generate tests for a client implementation, add this line to `client_rough.hz`:

```haze
#tests[3] Client |= eventually[3] ok
```

Haze uses the best-supported rate, `fail = 0.1`, for the replay cases. It prints the three
most likely runs in order, then the remaining run on which the client gives up:

```
client_rough.hz:15:1: info: #tests[3] Client |= eventually[3] ok
  runs at fail = 0.1, the most possible parameter values
  the 3 most likely runs make up 0.999 of the probability
  the property fails with probability 0.001; all the failing runs are listed
  run 1 · probability 0.9 · cumulative 0.9 · passes
    step 1: ok = true
    state: attempts = 1, ok = true
  run 2 · probability 0.09 · cumulative 0.99 · passes
    step 1: ok = false
    step 2: ok = true
    state: attempts = 2, ok = true
  run 3 · probability 0.009 · cumulative 0.999 · passes
    step 1: ok = false
    step 2: ok = false
    step 3: ok = true
    state: attempts = 3, ok = true
  failing run · probability 0.001 · fails
    step 1: ok = false
    step 2: ok = false
    step 3: ok = false
    state: attempts = 3, ok = false
  statistical test at fail = 0.2: a run of code that matches the model fails this property with probability 0.008. Run the real code 8755 times and allow up to 113 failures: code that matches the model then fails the test with probability ≈7.88428e-7, and code that fails twice as often is caught with probability ≈0.990002
```

For run 2, make the first call fail and the second succeed. The client should stop with
`attempts = 2` and `ok = true`. Replay the other runs the same way.

The last line sizes a different test, for independent runs with random losses. It uses
`fail = 0.2`, where the client gives up most often: 0.2³ = 0.008. At that rate the plan
allows up to 113 failures in 8,755 runs. Use that allowance, not a requirement that every
run succeed. [Testing real code](../examples/Conformance/README.md) shows how to run both
kinds of test against an implementation.

## Next steps

- The [tour](https://haze-lang.pages.dev/tour/) covers the rest of the language in short,
  editable chapters.
- The [tutorial](https://github.com/ritabratamaiti/haze-lang/blob/main/examples/Tutorial/JobWorker.hz)
  builds a larger model of a background job worker, with its output in a file next to it.
- The [gallery](https://haze-lang.pages.dev/gallery/) has complete models from software and other
  fields.
- The [language reference](Language-Reference.md) describes every construct.
