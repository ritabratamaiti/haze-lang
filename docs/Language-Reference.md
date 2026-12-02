# Language reference

This reference covers the declarations, expressions, and queries in Haze 0.1. For a worked
example, start with [your first model](Getting-Started.md) or the
[tour](https://haze-lang.pages.dev/tour/).

Put a model and its checks in the same `.hz` file. Haze parses the file, then elaborates,
checks, and runs its declarations in order. A declaration enters the environment only if
it succeeds. If the checker rejects it, later declarations still run but can't use the
rejected name. A syntax error, by contrast, can prevent the file from being parsed.

## The parts of a file

Define a name before using it in another declaration. This is a common file order, not a
required sequence of sections:

1. Settings, such as the fuzzy logic in use
2. Enumeration types
3. Fuzzy parameters
4. Random inputs and derived values
5. Functions, including fuzzy sets
6. Observations
7. Transition systems
8. Claims and theorems
9. Queries

### Settings

`logic` selects how `and`, `or`, and `implies` combine degrees of truth in subsequent
declarations. It doesn't change Boolean logic.

```haze
logic godel        -- min and max (the default; `zadeh` is a synonym)
logic product      -- multiplication and probabilistic sum
logic lukasiewicz  -- max(0, a + b - 1) and min(1, a + b)
```

`explore N` sets the state budget for subsequent unbounded checks in the file (see
[Claims and theorems](#claims-and-theorems)). The default is 100,000. Use `haze --states N`
to change the default for the whole invocation.

```haze
explore 5000
```

### Enumeration types

`enum` introduces a type and names its possible values. Each value name must be unique in
the file, even across different enumeration types:

```haze
enum Phase = Sending | Waiting | Done | GaveUp
```

### Fuzzy parameters

`param` lists candidate values for a fixed but uncertain quantity, such as the loss rate
of a network. Each entry gives a value and its possibility on a scale from 0 to 1:

```haze
param loss : Num ~= {0.01: 0.6, 0.02: 1, 0.05: 0.5, 0.1: 0.2}
```

Use distinct literals of the declared type. At least one value must have possibility 1;
this makes the distribution of possibilities _normal_. The possibilities need not sum to
1. Haze skips values with possibility 0. Depending on a fuzzy parameter contributes `fuzzy`
to a term's grade.

### Random inputs and derived values

Use `input` for a random value with a specified distribution. Use `def` without a parameter
list for a value computed from earlier declarations. It can also make random choices:

```haze
input size : Size ~ {Small: 0.6, Medium: 0.3, Large: 0.1}
def work_ms : Num := match size { Small => 40, Medium => 200, Large => 900 }
```

Both declarations bind a value once per _world_. Reading `size` again doesn't draw another
size, and reading `work_ms` doesn't recompute it. `#outcomes` and counterexamples identify
worlds by their inputs; they don't list derived `def` values as inputs.

An optional grade after the type sets an upper limit. The kernel rejects the definition if
its inferred grade exceeds that limit:

```haze
def noisy : Num @crisp := uniform(1, 3)   -- rejected: the term has grade prob
```

### Functions and fuzzy sets

A `def` with a parameter list declares a function, even if the list is empty. A random
choice in the body is fresh at each call; a reference to an earlier input still reads its
value in the current world:

```haze
def call_succeeds(timeout : Num) : Bool :=
  if work_ms <= timeout then flip(0.95) else flip(0.2)

def stored() : Bool := not flip(drop)    -- a new coin flip on every call
```

Functions may call themselves. Each nested call uses one unit of _fuel_; the default is
1000, and `--fuel` changes it. A call that runs out of fuel has an unknown outcome, which
can widen a property's interval. A recursive function's grade includes `partial`.

A one-argument function returning `Deg` defines a _fuzzy set_. Use `is` to test membership:

```haze
def hot(x : Num) : Deg := ramp_up(x, 25, 35)
claim warm_day : temp is hot
claim very_warm_day : temp is very hot
```

### Observations

`observe` conditions subsequent checks on Boolean evidence. Haze keeps the worlds where
the condition holds and renormalizes their probabilities by Bayes' rule:

```haze
observe timeouts
observe not cache_misses
```

The output gives the probability of the evidence. Haze discards parameter assignments that
make the evidence impossible. It rejects the observation if none survive or if it can't
decide the condition within the fuel limit.

### Transition systems

A `system` declares the initial values of its state variables and a `step` block that updates
them. Step 0 is the initial state, before the block runs:

```haze
system Worker {
  var phase : Phase := Calling
  var calls : Num := 0
  step {
    match phase {
      Calling => {
        calls := calls + 1
        if flip(0.9) { phase := Done } else { phase := Backoff }
      }
      Backoff => { if calls < 3 { phase := Calling } else { phase := Failed } }
      _ => skip
    }
    assert calls <= 3
  }
}
```

Use these statements inside a step:

* `x := e` assigns to a state variable.
* `let x := e` binds a local variable for the rest of the block.
* `if c { … } else if c' { … } else { … }` selects a branch. The `then` keyword is optional.
* `match e { C => { … }, _ => … }` selects an arm. An arm can be a block or a single
  statement. Commas between arms are optional. If no arm matches, the statement does nothing.
* `assert e` crashes the system if the assertion fails.
* `skip` leaves the state unchanged.

Semicolons between statements are optional. After a failed `assert`, Haze skips the rest
of that step and freezes the state for all later steps on that run. Use `crashed` in a
property to check for this outcome.

To compare variants, declare system parameters. The step and the state initializers can
read those parameters, but the step can't assign to them. Supply every parameter when you
refer to the system in a property:

```haze
system Pipeline(generated_tests : Bool, review : Bool) {
  var stage : Stage := Writing
  …
}
claim wrong_merge : Pipeline(true, false) |= after[3] (stage == Merged and wrong)
```

### Claims and theorems

Use a `claim` to name a property's result or require a probability bound. Use a `theorem`
when the property must hold with certainty:

```haze
claim double_charge_risk : Naive |= eventually[6] charges >= 2
claim delivered : Naive |= eventually[6] phase == Done with prob >= 0.99
claim stay_wins : pick == car with prob <= 0.34
theorem single_charge : Idempotent |= always[6] charges <= 1
```

A claim without a bound reports the result without imposing a threshold. `with prob >= q`
requires belief of at least `q`; `with prob <= q` requires plausibility of at most `q`.
A theorem requires belief 1 for the stated property. On a bounded Boolean check this
excludes every failing run with positive probability, at every parameter assignment with
positive possibility. An unresolved outcome that could lower the belief prevents acceptance.

A property is a term of type `Bool` or `Deg`, optionally about a system:

| Form | Meaning |
|---|---|
| `φ` | `φ` in the current worlds |
| `S \|= φ` | `φ` in the initial states of `S` |
| `S \|= after[k] φ` | `φ` after `k` steps |
| `S \|= always[k] φ` | `φ` at every step from 0 to `k` |
| `S \|= eventually[k] φ` | `φ` at some step from 0 to `k` |
| `S \|= always φ` | `φ` at every step, forever |
| `S \|= eventually φ` | `φ` at some step, however late |

In a property about `S`, you can use the state variables of `S` and `crashed`. For a `Deg`
property, `always` takes the lowest degree along each path and `eventually` the highest.

Without a bound, `always` and `eventually` refer to runs of any length. Haze explores the
reachable states and solves equations on that graph instead of picking a large step count.
For example, the games below can last any number of rounds, and Haze computes these results
exactly:

```haze
claim shooter_wins : Craps |= eventually phase == Won       -- exactly 244/495
#expect Game(0.5) |= steps until money == 0 or money == 6   -- exactly 9
```

`#expect S |= steps until φ` asks for the expected number of steps until a `Bool` property
first holds. A positive probability of never reaching `φ` makes the expectation infinite.

If exploration reaches its `explore` budget, Haze treats behavior beyond the frontier as
unknown. A counter without an upper limit can produce infinitely many states, yet a
probability interval can still be narrow if few runs reach the unexplored states. A queue
that usually stays short can have this behavior; a random walk that drifts away may keep a
wide interval even at a higher budget. Large components can also produce certified bounds
rather than a single fraction.

Use `given` to restrict the question to runs or worlds where a condition holds. Here the
denominator is the probability of `stage == Merged` at step 3:

```haze
#prob Pipeline(true, true) |= after[3] wrong given stage == Merged
claim precision_target : Pipeline(true, true) |= after[3] wrong given stage == Merged
  with prob <= 0.02
```

Haze checks the Boolean condition at the same step as the property. In claims, theorems,
and `#prob`, use `given` with `after[k]` or with no temporal operator. The condition must be
possible at every surviving parameter assignment. Unlike `observe`, `given` applies only
to this property.

For a rejected theorem or `with prob >=` claim, Haze shows the first failing configuration
it finds, with the parameter values, inputs, state, and any witnesses it finds for leading
`forall` variables. For `with prob <=`, the useful example is a run where the property
*holds*. A witness to a failed bound comes from an assignment whose result breaks it. Haze
omits irrelevant variables; if uncertainty alone prevents acceptance, there may be no
concrete counterexample.

### Queries

Queries print information about the model without changing it:

| Command | Prints |
|---|---|
| `#check e` | The type and grade of `e`. |
| `#eval e` | The exact distribution of `e`, for each parameter value if they differ. With `S \|= after[k] e`, the distribution at step `k`. |
| `#prob φ` | The belief and plausibility of a property. |
| `#expect e` | The expectation of a number, or its lower and upper expectations when fuzzy parameters are involved. With `S \|= steps until φ`, the expected number of steps until `φ` holds. |
| `#outcomes e` | The outcome of `e` for each combination of input values, with its probability. |
| `#tests[n] S \|= φ` | The `n` most likely runs of `S` as test cases (10 without `[n]`), how much of the probability they cover, the most likely failing runs, and a statistical test for code that should match the model. See below. |
| `#print x` | A summary of the declaration `x`, including its grade or result. |

### Probability-weighted tests

`#tests[n] S |= φ` generates replay cases for a bounded system property. Use `after[k]`,
`always[k]`, or `eventually[k]`; `given` isn't supported. Haze orders the suite by exact
run probability, most likely first. Each entry gives the probability, the cumulative
probability of the suite so far, the verdict for `φ`, the random decisions, and the final state:

```
run 2 · probability 0.019208 · cumulative 0.979608 · passes
  step 1: request_lost = true
  step 3: request_lost = false, response_lost = false
  state: phase = Done, attempts = 2, charges = 1, acked = true, latency = 1080
```

In this run `request_lost` tells a harness which network decision to replay. Name decisions
with `let` or assign them to state variables to get those labels. Decisions in an `if` or
`match` use the condition as the label. Two runs can have the same final state and different
decisions; replay needs a separate case for each. A run ends when it reaches the horizon,
the system stops changing, or the result is settled (for example, a Boolean `always`
property fails or an `eventually` property holds).

The first `n` runs form the suite. Coverage is their combined probability. Haze also looks
for the most likely failures, including ones outside the suite. It stops looking after
three failing runs, after accounting for all failure probability, or after the search
budget of 200,000 partial-run expansions.

The last line sizes a different kind of test. Suppose independent runs of matching code
fail a Boolean property with probability `q`. Haze seeks the smallest run count and a
failure allowance that meet both thresholds:

- At `q`, the chance of rejecting matching code is at most one in a million.
- At twice `q`, the chance of detecting the higher failure rate is at least 0.99. For
  `q ≥ 1/2`, the comparison rate is halfway between `q` and 1 instead.

If `φ` never fails in the model, any single failure in the code is a mismatch; no sample
size calculation is needed. If Haze can't size a statistical test within 10 million runs,
it reports that limit. With fuzzy parameters, replay uses an assignment with the highest
possibility. Statistical sizing uses the possible assignment where `φ` fails most often.

## Expressions

The table lists the forms of expression from the loosest-binding to the tightest:

| Syntax | Meaning |
|---|---|
| `if c then a else b` | A conditional. If `c : Deg`, it's a _stochastic_ conditional that takes `a` with probability `c`. |
| `let x := e in b` | A local definition. |
| `forall x in a..b, φ`, `exists x in a..b, φ` | Quantifiers over the integers from `a` to `b`. On degrees they take the minimum or maximum. |
| `φ implies ψ`, `φ -> ψ` | Implication. |
| `φ or ψ` | Disjunction. |
| `φ and ψ` | Conjunction. |
| `not φ` | Negation. |
| `==`, `!=`, `<`, `<=`, `>`, `>=` | Comparisons, which return `Bool`. |
| `x is f`, `x is very f`, `x is not f` | Membership in a fuzzy set, with hedges. |
| `+`, `-` and then `*`, `/` | Arithmetic on exact rational numbers. |
| `-x` | Negation of a number. |

Two `Bool` operands use ordinary Boolean logic. If either operand is a `Deg`, the connective
uses the active fuzzy logic, with `true` as 1 and `false` as 0. On a degree `x`, `not`
returns `1 - x`. The hedge `very` squares the degree, making intermediate membership stricter.

Basic expressions include numeric literals such as `3` and `0.25`, `true`, `false`, names,
function calls, parenthesized expressions, and `match e { C => a, _ => b }`. A categorical
distribution pairs values with their probabilities:

```haze
{Small: 0.6, Medium: 0.3, Large: 0.1}
```

Weights must be nonnegative and sum to exactly 1. The kernel checks constant weights
directly. A weight can also depend on a parameter or another value, as in
`{Correct: solves, Wrong: 1 - solves}`; Haze checks computed weights when it evaluates
the distribution.

### Built-in functions

| Function | Result |
|---|---|
| `flip(p)`, `bernoulli(p)` | `true` with probability `p`. |
| `uniform(a, b)` | An integer from `a` to `b`, each with the same probability. |
| `binomial(n, p)` | The number of successes in `n` independent trials with probability `p`. |
| `tri(x, a, b, c)` | A triangular membership degree: 0 outside `a`–`c` and 1 at `b`. |
| `trap(x, a, b, c, d)` | A trapezoidal membership degree: rising from `a` to `b`, 1 until `c`, falling until `d`. |
| `ramp_up(x, a, b)`, `ramp_down(x, a, b)` | A degree that rises (or falls) linearly from `a` to `b`. |
| `abs`, `floor`, `min`, `max` | The usual operations on numbers. |
| `deg(e)`, `num(e)` | Conversions to `Deg` (checked to be between 0 and 1) and to `Num`. |

## Types and grades

The types are `Bool`, `Num` (exact rationals), `Deg` (degrees of truth from 0 to 1), and
user-declared enumeration types. You can use a `Bool` where a `Deg` is expected and a `Deg`
where a `Num` is expected. A number used as a `Deg` must lie in [0, 1]. If the branches of
a conditional have different but compatible types, the result uses the more general type.

Every term also has a _grade_, which records the kinds of uncertainty it can carry:

| Grade | Meaning |
|---|---|
| `crisp` | Deterministic, with no fuzzy parameters, and always terminating. |
| `prob` | Depends on random choices. |
| `fuzzy` | Depends on fuzzy parameters. |
| `partial` | Calls a recursive function, so its outcome can be unknown. |

`prob+fuzzy`, for example, means the term depends on a random choice and a fuzzy parameter.
Use `#check` for an expression or `#print` for a declaration. An `@` annotation on a
definition sets an upper limit, not a way to coerce the term to a lower grade.

## Lexical structure

* Line comments start with `--`, and block comments are written `/- … -/`.
* Identifiers start with a letter and contain letters, digits, `_` and `'`.
* The keywords are `logic`, `enum`, `param`, `input`, `def`, `observe`, `system`, `var`,
  `step`, `claim`, `theorem`, `with`, `prob`, `if`, `then`, `else`, `let`, `in`,
  `forall`, `exists`, `match`, `and`, `or`, `not`, `implies`, `is`, `very`, `true`,
  `false`, `assert`, `skip`, `always`, `eventually`, `after` and `given`.
* `explore`, `steps` and `until` have a special meaning only where they're used, at the start of
  a declaration and after `|=`, and can be used as names elsewhere.
* The symbols `≈`, `≤`, `≥`, `≠`, `⊨`, `→` and `⇒` may be written instead of `~=`, `<=`,
  `>=`, `!=`, `|=`, `->` and `=>`.

## Results and messages

Text diagnostics start with `file:line:column: severity: text`. The severity is `info` or
`error`.

For a claim or `#prob`, Haze prints one probability if the bounds coincide. Otherwise it
prints _belief_ (lower bound) and _plausibility_ (upper bound). If assignments of fuzzy
parameters give different results, a table shows each assignment's possibility `π` next
to its result. [Reading results](Reading-Results.md) explains the output;
[Design and semantics](Design.md#fuzzy-parameters) defines how the bounds combine assignments.

With more than six assignments, the summary shows a lowest result, a highest result, and
an assignment of highest possibility. It ranks the parameters by the range of results
when one parameter varies and the others keep their best-supported values. Parameters
irrelevant to the check are omitted.

An unbounded result may have a note about the `explore` limit: behavior beyond the
unexpanded states counts as unknown. A separate note identifies large components for
which Haze proposed numerical bounds and checked them with rational arithmetic. Both can
contribute to the width of the reported interval.

The checker uses exact rationals for model values. Text output rounds long decimal
expansions, appending the fraction when short enough, as in `0.666667 (=2/3)`, or using
`≈` to mark an approximation. For rounded values of magnitude below 0.001 it uses scientific
notation, as in `≈1.37018e-8 (=1/72982849)`.

## Limits

| Bounded check or expression | Limit |
|---|---|
| Temporal horizon | 100,000 steps |
| `uniform` range or quantifier range | 100,000 values |
| `binomial` | 10,000 trials |
| Distinct configurations per step | 2,000,000 after merging and dropping irrelevant state |

Exceeding the configuration limit is an error. It differs from reaching an exploration budget.

Unbounded `always`, `eventually`, and expected-step queries have no step horizon. Their
default *exploration budget* is 100,000 states. Change it with `explore N` or `--states N`.
If exploration stops there, the checker counts unknown continuations in its bounds. A
different threshold governs the solver: Haze solves mutually reachable groups of at most
120 states exactly and uses certified bounds for larger groups.

The configuration count in the output is specific to the property. Haze builds only the
inputs and parameters the check or an earlier observation can read. It also tracks state
variables through their assignments, including the conditions that control them. A clock or
counter that can't influence the property doesn't split configurations.

Haze can check parameter assignments in parallel. It can also divide large frontiers and
levels of a breadth-first search across cores, or split random choices inside a step when
the frontier is small. The result doesn't depend on the number of cores.

For command options, exit status, and JSON fields, see [Command line and JSON](Command-Line.md).
