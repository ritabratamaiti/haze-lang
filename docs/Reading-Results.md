# Reading results

When a check fails, start with the source location and the verdict. The probability or bounds
tell you how close the model came to the requirement. If Haze found a counterexample, the
lines below the verdict identify one way the property can fail.

## Messages

Every message starts with a location and a severity:

```
client.hz:16:1: info: theorem at_most_three
```

Here `16:1` means line 16, column 1 of `client.hz`. `info` marks a result or accepted
declaration; `error` marks a rejected declaration or a mistake in the source. A rejected
theorem doesn't stop Haze from checking later declarations. The process exits with status 1
if a file has errors, 0 if all files pass, or 2 for invalid arguments or an unreadable file.

## Probabilities, belief and plausibility

When the lower and upper bounds agree, Haze prints one probability:

```
  probability 0.999
```

When they differ, the report shows both ends of the interval:

```
  belief 0.9969 · plausibility 0.999438 (=15991/16000)
```

The lower bound is the *belief*; the upper bound is the *plausibility*. For example, the
result above meets a minimum of 0.99 because its belief is 0.9969. With fuzzy parameters,
Haze computes both bounds from the per-assignment results and their possibilities.
[Fuzzy parameters](Fuzzy-Parameters.md) shows why the bounds need not be the lowest and
highest probabilities in the table.

An interval doesn't necessarily mean a parameter is fuzzy. A call can run out of fuel
(`--fuel`), or an unbounded check can reach its exploration budget. Haze counts unknown
behavior against the lower bound and in favor of the upper bound. An unbounded check can
also return certified bounds for a large component.

## Exact numbers

Haze compares exact rationals, even when it rounds the text it prints. Integers and decimals
of up to six places print exactly. For longer expansions, look for `≈` or a fraction in
parentheses:

```
  probability 0.666667 (=2/3)
  probability ≈0.492929 (=244/495)
  belief ≈0.998319 · plausibility ≈0.99997
```

For rounded numbers with magnitude below 0.001, Haze uses scientific notation, as in
`≈1.37018e-8 (=1/72982849)`. To read model probabilities or interval endpoints without
display rounding, use `--json`: a string such as `"244/495"` gives the fraction directly.

## Claims and theorems

The number describes the property. The verdict compares that number with what you asked Haze
to establish. Here a `graded` result still passes the claim:

```
client.hz:15:1: info: claim usually_succeeds
  probability 0.999 · graded
  grade prob · 1 parameter assignment(s) · ≤1 states/step
  bound holds: belief ≥ 0.999
```

The label beside the number describes the result before any threshold comparison:

| Word | Meaning |
|---|---|
| `proved` | The belief is 1, and the property doesn't involve chance or fuzzy parameters. |
| `holds with certainty` | The belief is 1, for a property that involves chance or fuzzy parameters. |
| `refuted` | The plausibility is 0, and the property doesn't involve chance or fuzzy parameters. |
| `fails with certainty` | The plausibility is 0, for a property that involves chance or fuzzy parameters. |
| `graded` | Anything in between. |

The next line gives the property's [grade](Language-Reference.md#types-and-grades) and the
number of parameter assignments checked. `states/step` is the peak number of distinct
configurations tracked at one step; `reachable states` is the count found by an unbounded
check. Neither is a count of complete runs. Distinct runs can reach the same configuration,
and variables that can't affect this property don't distinguish configurations.

The verdict says whether the declaration was accepted:

| Verdict | When |
|---|---|
| `theorem accepted` | The belief is 1. |
| `theorem rejected: belief is …, not 1` | The belief is below 1. |
| `bound holds: belief ≥ q` | A `with prob >= q` bound, when the belief is at least `q`. |
| `bound fails: belief … < q` | The same bound, when the belief is below `q`. |
| `bound holds: plausibility ≤ q` | A `with prob <= q` bound, when the plausibility is at most `q`. |
| `bound fails: plausibility … > q` | The same bound, when the plausibility is above `q`. |

A claim without a bound reports the result but imposes no threshold. A low probability on
its own doesn't reject the declaration.

## Results by parameter value

When a result depends on fuzzy parameters, a table shows the result for each combination of
values, with its possibility `π`:

```
  by fuzzy parameter (π = possibility):
    fail = 0.05  π 0.5     0.999875
    fail = 0.1   π 1       0.999
    fail = 0.2   π 0.3     0.992
```

In the last row, `π 0.3` is the possibility of the rate `fail = 0.2`. The probability of
success *at that rate* is 0.992.

With more than six combinations, Haze summarizes the lowest and highest results and a
best-supported assignment. It then varies one parameter at a time while holding the others
at that assignment:

```
  by fuzzy parameter (π = possibility), 9 assignments:
    lowest          a1 = 0.1, a2 = 0.4  π 0.5     0.04
    highest         a1 = 0.3, a2 = 0.6  π 0.5     0.18
    most possible   a1 = 0.2, a2 = 0.5  π 1       0.1
  what moves the result most (each parameter varied alone, the others at their most possible values):
    a1: 0.1 → 0.05, 0.2 → 0.1, 0.3 → 0.15  (range 0.1)
    a2: 0.4 → 0.08, 0.5 → 0.1, 0.6 → 0.12  (range 0.04)
```

Varying `a1` here moves the result from 0.05 to 0.15, a range of 0.1. The range for `a2` is
0.04, so `a1` appears first. That's a comparison at the displayed settings, not a ranking for
every combination. Haze leaves out parameters that can't affect the check.

## Counterexamples

For a rejected theorem or `with prob >=` claim, look for a run where the property falls
short. Here a second charge breaks the theorem at step 3:

```
payments_retry.hz:97:1: error: theorem naive_single_charge
  ...
  counterexample at step 3 (path mass ≈9.801e-5 (=9801/100000000), degree 0):
    parameters: loss = 0.01
    state: phase = Waiting, attempts = 2, charges = 2
```

The *path mass* is the probability mass leading to the reported failure at that step, not
the probability of all failures. The *degree* is 0 for a false Boolean property; for a fuzzy
property it can lie between 0 and 1. An `eventually` counterexample instead says “never
reached on this path.” The remaining lines identify the relevant parameter values, random
inputs, and system state. Variables that can't affect the property aren't shown.

For a failed bound, Haze looks in an assignment whose result breaks that bound. The first
witness it finds needn't be the most likely; use `#tests` to list likely failures on a
bounded property. A rejection can also mean the checker couldn't establish the requirement,
for example because a path is unknown. In that case there may be no witness.

For a property with `forall` at the front, a further line gives values that make the property
false:

```
    falsified by x = 7
```

For a rejected `with prob <=` claim, the useful example goes the other way: a run where the
event *happens*. In this example the allowed maximum is 0.5:

```
  bound fails: plausibility 1 > 0.5
  a run where it happens, at step 3 (path mass 1):
    state: n = 3
```

For a property without a system, there are no steps, so Haze shows a *world*: one combination of
the random inputs, with its probability.

## Properties without a bound

Results for `always` and `eventually` without a bound, and for `#expect … steps until`, can carry
two notes:

```
  exploration stopped at 300 states; what follows the unexplored states counts as unknown (raise the limit with `explore N` or --states)
  components with more than 120 states were solved in floating point, and their bounds checked in exact arithmetic
```

The first note means the checker stopped before expanding every state. Raising `explore` or
`--states` can tighten the interval if less probability reaches the new frontier. That often
helps for a queue that usually stays short. A random walk that drifts away may keep reaching
the frontier even when you move it farther out.

The second note is about the solver, not the exploration budget. For a strongly connected
group of more than 120 states, Haze proposes lower and upper bounds in floating point and
checks the inequalities in rational arithmetic. The interval encloses the answer.

If a run has positive probability of *never* reaching the condition, `steps until` has
infinite expectation. That's different from not knowing the answer because of a limit:

```
  expected steps ∞
  with positive probability the property never holds, so the expectation is infinite
```

## Tests

For `#tests`, the cumulative probability tells you how much of the model's behavior the
listed suite covers. It isn't a line-coverage percentage. See [Probability-weighted tests](Language-Reference.md#probability-weighted-tests)
for the fields and [Testing real code](../examples/Conformance/README.md) for a replay harness.

## Machine-readable output

`haze --json` prints the same results as one JSON object per line, with exact fractions. The
fields are listed in [Command line and JSON](Command-Line.md#json-output).
