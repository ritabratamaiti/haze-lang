# Checking real code against a Haze model

A conformance test checks whether an implementation behaves like its model under the same
inputs. Haze supplies expected outcomes and replay cases as [JSON](../../docs/Command-Line.md#json-output).
The test gives those decisions to the implementation and compares the observed result.

Here the implementation is a Python payment client. A lost reply triggers a retry even
when the server has already charged the card. The harness controls which requests and replies
get lost so it can check both the charge count and whether the client received a receipt.

The [`payments`](payments) folder contains the [model](payments/payments.hz), the
[client](payments/payments_client.py), an [exhaustive comparison](payments/test_conformance.py)
and a [test that replays generated runs](payments/test_weighted.py). To run the exhaustive
comparison from the repository root:

```sh
lake build
python examples/Conformance/payments/test_conformance.py
```

## The idea

There are two separate checks:

1. **Check the policy in the model.** Write down the client's state, how it handles a lost
   message, and the loss rates it must tolerate. Use a theorem for “charge at most once” and
   a claim with a probability bound for “acknowledge at least 99% of payments.” A rejected
   requirement gives `haze` a nonzero exit status, so CI can stop here.
2. **Check the implementation against the model.** Run the Python client with a scripted
   network. A client can agree on ordinary deliveries and still charge twice when it retries
   after a lost reply. The harness must exercise that case and compare the charges.

When the design changes, edit the model and rerun its requirements first. Then run the
conformance test against the changed client. That second run checks the Python behavior
against the model's verdict.

## The model

In [`payments.hz`](payments/payments.hz), the client retries after a timeout, up to three
attempts in total. The server uses an idempotency key to recognize the same payment on a
retry. Each request and each reply can be lost. Their loss rate is fixed within a run but
known only roughly, so the model declares it as a fuzzy parameter:

```haze
param loss : Num ~= {0.01: 0.6, 0.02: 1, 0.05: 0.5, 0.1: 0.2}

theorem single_charge : Client |= always[6] charges <= 1
theorem ack_means_charged : Client |= always[6] (acked implies charges == 1)
claim delivered : Client |= after[6] acked with prob >= 0.99

#eval Client |= after[6] phase
#eval Client |= after[6] latency
```

`always[6]` checks the charge requirements from the initial state through step 6.
`after[6] acked` checks whether the client has a reply at step 6. The `#eval` queries give the exact
distributions for comparison with the implementation, separately for each loss rate.

## The conformance test

The harness runs `haze --json` on the model. If the checker rejects a theorem or a claim,
the harness stops before running the implementation.

The client takes a network object as an argument. Whenever it asks that object whether a
message was lost, the harness tries both answers. It only needs the decisions the client
actually requests: no reply follows a lost request, and the client stops once a reply arrives.
With at most six decisions there are 15 complete patterns.

At each listed rate, the harness adds the probabilities of patterns with the same outcome.
It compares the distributions of final status, charges, attempts, and latency with Haze's,
as exact fractions. It also checks expected latency and tests the safety requirements on
each run. The scope of the comparison is the scripted network at the four listed loss rates.

As a check on the test itself, the harness substitutes three deliberately broken versions:
one permits an extra retry, one uses the wrong timeout, and one ignores idempotency keys.
The harness requires all three to fail conformance:

```
2. Comparing the implementation with the model, exactly, for every loss rate
  loss 1/100  P(Done) = 999992119401/1000000000000  P(2+ charges) = 0  E[latency] = 100.3033 ms
  ...
  implementation CONFORMS to payments.hz
3. Checking that the test catches bugs
  mutant caught   one retry too many (MAX_ATTEMPTS = 4)
  mutant caught   timeout of 900 ms instead of 1000 ms
  mutant caught   server without idempotency keys
PASS
```

Exhaustive replay is practical here because there are only 15 patterns. If you can't afford
every pattern, you can select runs by probability and measure what the selection leaves out.

## Probability-weighted testing

Here coverage means the **sum of the modeled probabilities of the replay cases**, not the
fraction of Python lines they execute. The model asks for six runs of the charge check and
three of the acknowledgment check:

```haze
#tests[6] Client |= always[6] charges <= 1
#tests[3] Client |= after[6] acked
```

Haze lists runs in decreasing probability at `loss = 0.02`, the best-supported rate. The six
most likely runs of the first query cover about 99.96% of the probability at that rate.
The acknowledgment query adds failing runs. Each run names the random decisions
(`let request_lost := flip(loss)`, for example) and gives the final state:

```
run 3 · probability ≈0.018824 · cumulative ≈0.998432 · passes
  step 1: request_lost = false, response_lost = true
  step 3: request_lost = false, response_lost = false
  state: phase = Done, attempts = 2, charges = 1, acked = true, latency = 1080
```

[`test_weighted.py`](payments/test_weighted.py) reads `haze --json` and replays each distinct
run against the Python client. In run 3, the first request arrives but its reply doesn't.
Both messages arrive on the retry. The client should finish with two attempts, one charge,
and 1080 ms of latency. The harness checks the final state and whether the client used
exactly the scripted decisions.

A matching client can still end a payment without an acknowledgment if a request or reply
is lost on each of its three attempts. For independent runs with random losses, the test
therefore counts failed payments rather than requiring every payment to succeed:

```
statistical test at loss = 0.1: a run of code that matches the model fails this property with
probability 0.006859. Run the real code 10214 times and allow up to 113 failures: code that
matches the model then fails the test with probability ≈8.10684e-7, and code that fails twice as
often is caught with probability ≈0.990011
```

This plan uses the highest failure rate among the listed assignments, at `loss = 0.1`, not
the 2% rate used for replay. The request and its reply both arrive with probability 0.9².
The chance of going three attempts without an acknowledgment is (1 − 0.9²)³ = 0.006859.
Haze sizes the run count and failure allowance to keep the false-alarm probability at
most one in a million and to detect twice that failure rate with probability at least 0.99.
For this example, 114 failed payments in 10,214 runs would fail the test; 113 would pass.

The script runs the replay and statistical checks on the client and four broken versions.
If replay catches a difference, the report gives the run's modeled probability:

```
1. Replaying the 9 runs that Haze generated
  the most likely runs cover 0.999569 of the probability
2. Statistical test of the delivery requirement
  10214 payments at loss 1/10: 89 failed, 113 allowed -> pass
3. Mutants
  mutant caught  server without idempotency keys
         by a replayed run of probability 0.0188 (charges 2 (model 1))
  mutant caught  one retry too many (MAX_ATTEMPTS = 4)
         by a replayed run of probability 8e-06 (the client asked the network more often than the model does)
  ...
PASS
```

The extra-retry version differs only after three attempts without an acknowledgment.
The six most likely runs miss it. One of the failing delivery runs asks the Python client
to stop after the third attempt, but that client asks the network for another decision.

Run it from the repository root after `lake build`:

```sh
python examples/Conformance/payments/test_weighted.py
```

## Using this with your own code

Give the test control of the network, clock, or random number generator your component uses.
A script of decisions lets you replay a particular run; a seeded generator lets you repeat a
statistical test.

Model the information your requirement reads. For a retry policy, whether a request arrived
can matter even when its payload doesn't. If the loss rate is fixed but uncertain, list the
rates you want the harness to check as a fuzzy parameter. Keep the model next to the code
and run both checks in CI so a policy change and its tests can be reviewed together.
