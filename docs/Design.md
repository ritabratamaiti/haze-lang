# Design and semantics

When Haze accepts a claim, its kernel has checked the types and grades of a model and
computed bounds for the stated property. This page follows those checks from source text
to a verdict. It assumes some typed functional programming and basic probability. For help
writing a model, use the [tutorial](../examples/Tutorial/JobWorker.hz) or the
[language reference](Language-Reference.md).

## Starting from Lean

Haze borrows Lean 4's split between elaboration and kernel checking. The table traces a
declaration through Lean itself. File references are relative to the pinned toolchain's
source directory:
`~/.elan/toolchains/leanprover--lean4---v4.35.0/src/lean`.

| Stage | In Lean | What it does |
|---|---|---|
| Syntax | `Syntax` (`Init/Prelude.lean:5119`), `Lean/Parser` | An extensible parser produces untyped syntax trees, which macros can rewrite before elaboration. |
| Elaboration | `Lean/Elab`, `elabTermAux` (`Lean/Elab/Term/TermElabM.lean:1851`) | The elaborator turns syntax into typed terms: it resolves names, inserts coercions and implicit arguments, solves metavariables and runs tactics. Elaborators for each kind of syntax are looked up in the `termElabAttribute` table (`TermElabM.lean:637–654`), which built-in and user-defined elaborators share. |
| Core terms | `Expr` (`Lean/Expr.lean:298`) | Terms of a dependent type theory with universes and inductive types. Bound variables are de Bruijn indices, and binder names are kept only for printing. |
| Declarations | `Declaration` (`Lean/Declaration.lean:185`), `ConstantInfo` (`:430`) | Axioms, definitions, theorems, opaque constants and inductive types. A theorem is a constant whose value is a proof. |
| Kernel | `addDecl` (`Lean/AddDecl.lean:229`), `lean_add_decl` (`Lean/Environment.lean:296`) | A small type checker, written in C++, checks every declaration again before it enters the environment. |
| Driver | `processCommand`, `processCommands` (`Lean/Elab/Frontend.lean:64, 79`) | Commands are parsed and elaborated one at a time, threading the environment and collecting messages. |

Name resolution, coercion insertion, and tactic execution happen before kernel checking.
A mistake in one of those operations can produce the wrong term, but the elaborator can't
make Lean accept an ill-typed term merely by assigning it a type.

### Why Haze has its own kernel

Lean's kernel checks whether a term has a stated type. For a theorem, the term is a proof
of the proposition. A Haze claim asks a different question: with the random events and
parameter values in this model, what are the bounds on the property? Making that a
primitive judgment of Lean would change its proof rules and require a fork of its compiler
and runtime.

Haze instead defines its own core terms, elaborator, kernel, and environment of checked
declarations. Lean is the implementation language for these parts and the proof language
for some of their laws (see [Trust and testing](#trust-and-testing)). A Haze verdict isn't a
proof term produced for Lean's kernel.

### How the parts correspond

| Lean | Haze | What changes |
|---|---|---|
| `Lean.Syntax`, `Lean.Parser` | `Haze.Syntax` | A fixed grammar for systems, claims and fuzzy literals. |
| `Lean.Elab` | `Haze.Elab` | An `if` whose condition is a `Deg` becomes the stochastic conditional `Expr.choose`. |
| `Lean.Expr` | `Haze.Expr`, `Haze.Stmt` | Adds stochastic conditionals, random primitives, categorical choice, system state and bounded quantifiers, and drops universes and dependent types. |
| `Lean.Declaration` | `Haze.Decl` and the records in `Haze.Env` | Adds fuzzy parameters, random nodes, transition systems, and theorems that store a belief–plausibility interval instead of a proof. |
| The kernel type checker | `Haze.Kernel.Check` | Decides the graded judgment `Γ ⊢ e : T @ g`, described below. |
| Kernel reduction | `Haze.Kernel.Eval`, `Haze.Kernel.Verify` | Evaluates distributions, checks properties of systems, and combines parameter assignments by α-cut integration. |
| `Lean.Environment.addDecl` | `Haze.Kernel.addDecl`, `Haze.Frontend.processDecl` | A declaration is added only after both the type checker and its semantic action succeed. |

## Grades

Each term has a type and a grade. The grade is a subset of `{prob, fuzzy, partial}`: `prob`
marks dependence on a random choice, `fuzzy` on a fuzzy parameter, and `partial` on a
computation that might run out of fuel. `crisp` is the empty set. Inclusion orders the
grades; the join `⊔` in the rules below is set union.

```
Γ ⊢ lit v : T @ crisp
Γ ⊢ gvar x : T @ grade(x)                          (a fuzzy parameter has grade fuzzy)
Γ ⊢ rand r args : T @ ⊔ grade(args) ⊔ prob
Γ ⊢ cat alts : T @ ⊔ grade(alts) ⊔ prob             (weights are non-negative and sum to 1)
Γ ⊢ call f args : ret(f) @ ⊔ grade(args) ⊔ latent(f)

Γ ⊢ c : Deg @ g₀     Γ ⊢ a : T @ g₁     Γ ⊢ b : T @ g₂
──────────────────────────────────────────────────────
Γ ⊢ choose c a b : T @ g₀ ⊔ g₁ ⊔ g₂ ⊔ prob
```

A call adds the function's *latent grade*, the uncertainty introduced by its body. A
recursive call refers to the very grade being inferred. The kernel starts at `partial`
and repeats inference until it reaches the least fixed point. Grades form a finite
join-semilattice with a top element (`Grade.le_iff_join` and `Grade.le_top` in
[`Haze/Theory.lean`](../Haze/Theory.lean)). With only three flags to add, the iteration
stops within four rounds.

A grade annotation sets an upper limit. The kernel rejects
`def noisy : Num @crisp := uniform(1, 3)` because `uniform` introduces `prob`.

## Semantics

### Exact numbers

Haze stores model numbers as Lean's `Rat`. A single probability and the endpoints of an
interval are rational numbers. For large components of an unbounded property, the solver
uses floating point to find candidate endpoints and rational arithmetic to check them (see
[Unbounded properties](#unbounded-properties)). Text output may round a value and give its
fraction next to it, as in `0.666667 (=2/3)`. For very small rounded values it uses scientific
notation: `≈1.37018e-8 (=1/72982849)`.

### Expressions

`Haze.Kernel.M` represents the finite distribution of an expression as a list of outcomes
with exact weights. An outcome is either a value or `Res.stuck` (evaluation ran out of
fuel). A runtime fault, such as division by zero or a degree outside [0, 1], is an error
in the model, not an outcome with an unknown value.

### Worlds

A world records the values of random nodes declared so far. Extending a world with a random
node gives one world per outcome; later references to the node in that world all read the
same value. `observe` discards worlds that contradict its condition and renormalizes the
remaining probabilities by Bayes' rule.

The front end records parameters, nodes, and observations in declaration order. For each
query, `Haze.Kernel.buildBranches` replays the declarations needed by the query or an earlier
observation. Unused slots get the unknown placeholder without evaluation. Otherwise, 20
independent inputs with 100 values each would require 100²⁰ worlds before the first query.
Haze still evaluates a node with its dependencies when it's declared, so a runtime error
points to that declaration even if no query reads it.

### Fuzzy parameters

A fuzzy parameter is a normal possibility distribution `π` over finitely many values: every
value has a possibility between 0 and 1, and at least one has possibility 1. Haze reads it as a
random set. Drawing `α` uniformly from `(0, 1]` gives the α-cut `{v | π v ≥ α}`, the set of
values that are still possible at level `α`.

Haze evaluates the property for each joint assignment `y` of the relevant parameters. The
possibility of `y` is the smallest possibility among its values. With `y` fixed, a system is
an ordinary Markov chain. Its result has bounds `[lo y, hi y]`. They can differ because of
unknown outcomes, incomplete exploration, or a certified rather than exact solve. To combine
assignments, take the smallest lower bound and largest upper bound in each α-cut:

```
Bel = (1 / π*) · Σⱼ (αⱼ - αⱼ₊₁) · min { lo y | π y ≥ αⱼ }
Pl  = (1 / π*) · Σⱼ (αⱼ - αⱼ₊₁) · max { hi y | π y ≥ αⱼ }
```

Here `α₁ > α₂ > … > αₙ` are the distinct possibilities of the assignments, `αₙ₊₁ = 0`, and `π*`
is the largest possibility. `π*` is 1 unless an observation has ruled out every assignment of
possibility 1.

Without fuzzy parameters there is just one assignment. If its result is exact, both numbers
equal the probability. For a true-or-false property that depends only on fuzzy parameters,
the bounds give the necessity and possibility from possibility theory. In
[`tests/basics.hz`](../tests/basics.hz), the parameter `load ≈ {50: 0.5, 70: 1, 90: 0.4}` gives
`load > 80` a possibility of 0.4 and `load <= 80` a necessity of 0.6. In general, the pair is the
belief and plausibility of Dempster–Shafer theory for the random set formed by combining the
α-cuts with the probabilistic model.

### Fuzzy truth

A `Bool` contributes 0 or 1. A `Deg` contributes its degree of truth, so the result bounds
the *expected degree*, not the probability that the degree equals 1. `and` and `or` use the
active fuzzy logic; `not` takes the complement of the degree.

### Systems and temporal properties

A configuration consists of a world, the values of the system's state variables, and a
crash flag. Each step executes the step block. A failed `assert` sets the flag and leaves
the system in that configuration for all later steps. The kernel advances the distribution
one step at a time, adding the probabilities of equal configurations. What it tracks along
the way depends on the property:

- `after[k] φ` is the expected degree of `φ` at step `k`.
- `always[k] φ` tracks the lowest degree of `φ` along each path from step 0 to step `k`. Paths
  whose lowest degree reaches 0 are dropped.
- `eventually[k] φ` tracks the highest degree along each path. Paths that reach 1 count as
  satisfied and aren't explored further.

For `always[k]` and `eventually[k]`, two paths must agree on their running minimum or
maximum as well as their configuration before they can merge. If execution reaches an
unknown outcome, Haze keeps whatever the prefix already establishes. For the remaining
behavior it takes the worst case for the lower bound and the best case for the upper bound.

### Unbounded properties

`always φ`, `eventually φ`, and `steps until φ` place no bound on run length. The kernel
doesn't approximate them by checking a large number of steps. `Haze.Kernel.Checker.explore`
searches the reachable configurations breadth first, up to the exploration budget. The
checker solves equations on the finite graph it found.

**Reachability.** For a `Bool` property, let `x_s` be the probability of eventually reaching
`φ` from state `s`. The test of `φ` can itself be random. If it holds in `s` with probability
`h_s`, then `x_s = h_s + (1 - h_s) Σ_t P(s, t) x_t`: either it holds now, or the next state
gets a chance. `always φ` is one minus the probability of ever reaching a failure.

For a `Deg` property, `eventually` takes the expected highest degree along the run, and
`always` the expected lowest. The layer-cake formula `E[X] = Σⱼ (θⱼ - θⱼ₋₁) P(X ≥ θⱼ)`
reduces the expectation to threshold probabilities. The checker solves a reachability
problem for each degree `θⱼ` the property takes.

**Expected steps.** If `c_s` is the probability that `φ` does not hold in state `s`, the
expected time satisfies `y_s = c_s (1 + Σ_t P(s, t) y_t)`. A positive probability of never
reaching `φ` makes the expectation infinite. Graph search identifies the states for which
the explored transitions already establish this.

**Solving a component.** `Haze.Kernel.Solve.solve` uses graph search to assign 0 to states
that can't reach a positive right-hand side. It splits the rest into strongly connected
components and solves them in reverse topological order: the values needed from successor
components are already known. Up to 120 states per component, it uses Gauss–Jordan
elimination over the rationals.

For a larger component Haze first seeks a floating-point solution using an LU factorization
of the band of `I - A`. Breadth-first numbering tends to keep the band narrow; a nonsingular
M-matrix such as `I - A` permits factorization without pivoting. The solver shifts its
solution down and up along a vector `v` with `(I - A) v ≈ 1` and rounds the candidates to
multiples of 2⁻⁶⁴.

Haze then checks two inequalities in exact arithmetic: `F l ≥ l` for the lower vector and
`F u ≤ u` for the upper vector, where `F x = b + A x`. Since `F` is monotone and its
iterates converge to the unique solution `x*`, the inequalities establish `l ≤ x* ≤ u`.
If rounding spoils a check, Haze widens the bounds and tries again, using the trivial
bounds if necessary. The certificate, not the floating-point estimate, is what justifies
the interval (compare optimistic value iteration, Hartmanns and Kaminski, 2020).

**Exploration budget.** When the search reaches its `explore` budget, states found but
not expanded have unknown successors. For a probability, the checker allows for both failure
and success beyond them. This can give useful bounds even on an infinite state space if
little probability reaches the unexplored part. For expected time the distinction matters:
an unknown continuation can leave the upper expectation infinite.

### Parallel checking

Each parameter assignment is independent, so the kernel can check assignments on separate
Lean tasks. Within an assignment it can distribute large frontiers (64 or more
configurations), breadth-first levels, and per-state property evaluations across tasks.
It joins the results in their original order.

A system with few states may still have many random choices in one step. With a small
frontier, `Haze.Kernel.M.bindSplit` looks for the first split into eight or more outcomes
and runs the remainder of the step for each outcome in parallel. For a query with four or
more parameter assignments, the kernel uses assignment-level parallelism without splitting
steps this way.

The benchmarks in [`bench`](../bench) cover these cases; `python scripts/bench.py` times them.
On a 20-thread laptop, the model with 81 parameter assignments went from 37 to 6.5 seconds and
the one with 4,096 random choices per step from 4.6 to 2.1 seconds. A model with a long horizon
on a small chain doesn't benefit, because each step depends on the one before.

The released checker runs on CPUs. In these models, branching step programs and exact
rational arithmetic account for most of the work; the floating-point solve takes a small
share. A different numerical solver, including one running on a GPU, would still have to
produce bounds that pass the same rational checks.

### Probability-weighted tests

For most queries the checker can merge runs that reach the same configuration. `#tests`
also needs to know which decisions to replay. It enables `ECtx.trace` during a step:
assignments, `let`, `if`, `match`, and `assert` record their decision when their term can
make a random choice. This distinguishes runs with different decisions without changing
the total probability of the configuration. Other queries leave tracing off.

`Haze.Kernel.Checker.weightedRuns` keeps partial runs in a heap, most probable first.
Extending a run multiplies its probability by at most 1. When the search takes a completed
run from the heap, no queued run or extension can outrank it. Ties follow discovery order.
The search stops once it has the requested suite and enough failing examples, if it exhausts
the runs, or after 200,000 partial-run expansions.

The statistical plan uses a one-sided binomial test for independent runs. For a modeled
failure probability `q`, Haze seeks the smallest run count `n` and, for that count, the
smallest failure allowance `c` with `P(Bin(n, q) > c) ≤ 10⁻⁶` and `P(Bin(n, q₂) > c) ≥ 0.99`.
Here `q₂` is twice `q` if `q < 1/2` and halfway from `q` to 1 otherwise. These floating-point
tail calculations size a test of other code. They don't enter a model's theorem or claim
verdict.

### Keeping state spaces small

`Haze.Kernel.relevantGlobals` follows reads through node definitions, function calls, and
the system's initialization and step. When building worlds, the checker needs only globals
reachable from those reads or an earlier observation. It can merge worlds that differ only
in values the check can't see.

If neither the property nor an observation depends on a fuzzy parameter, its value cannot
affect the per-assignment result. Its possibility distribution is normal, so every α-cut
contains at least one of its values. Omitting that parameter leaves the minimum and maximum
for each cut unchanged.

For state variables, `Haze.Kernel.coneOfInfluence` starts with the variables the property
reads and follows dependencies to closure. It includes the expressions assigned to a
variable, their local definitions, and the `if`, `match`, and random choices that control
the assignment. It keeps variables needed by an `assert`, since an assertion can crash the
system. It also keeps dependencies of function calls in assignments, since a call can run
out of fuel.

`Haze.Kernel.sliceStep` removes assignments to the other variables, which stay at an unread
placeholder value. Two configurations can then merge even if, for example, an irrelevant
clock would have shown different times.

### Claims and theorems

A claim without a bound records the interval without testing a threshold. For
`with prob >= q` the checker requires `q ≤ Bel`; for `with prob <= q` it requires `Pl ≤ q`.
A theorem requires `Bel = 1`: at each assignment of positive possibility the property holds
with probability 1, with no unresolved outcome that could lower the result. For a bounded
Boolean property, this rules out every failing path of positive probability. For unbounded
reachability, probability 1 means *almost surely*, not necessarily on every infinite path.

For a Boolean conditional property `φ given ψ`, let `N` be the probability that `ψ` and `φ`
both hold and `C` the probability that `ψ` holds but `φ` doesn't. The ratio is `N / (N + C)`.
Within each parameter assignment, unknown outcomes may give intervals for `N` and `C`.
The least and most favorable ratios are `N.lo / (N.lo + C.hi)` and `N.hi / (N.hi + C.lo)`;
if a denominator is zero, the corresponding endpoint defaults to 0 or 1. A condition known
to be impossible for any surviving assignment is an error. For a `Deg` property the same
calculation weights `N` by the degree of `φ` and `C` by its complement. Haze combines the
per-assignment intervals as above. Both `φ` and `ψ` must refer to the same step, so `given`
is limited to `after[k]` and properties without a temporal operator.

For a rejected theorem or `with prob >=` claim, Haze reports the first failing configuration
it finds, using an assignment whose result breaks the bound. For leading `forall`
quantifiers or conjunctions, the report can include values that falsify the body.
For a rejected `with prob <=` claim, a useful witness is a configuration where the event
*happens*. Haze searches for a counterexample to the negated property, such as `after[k] ¬φ`
for `after[k] φ` or `always[k] ¬φ` for `eventually[k] φ`. A bound may fail without a
concrete witness; the comparison uses the interval, not the example.

## Trust and testing

The trusted kernel in [`Haze/Kernel`](../Haze/Kernel) is about 2,000 lines of Lean including
documentation. `Haze.Kernel.addDecl` rechecks types and grades rather than relying on the
elaborator's judgments. For numerical bounds the kernel checks rational inequalities; it
doesn't trust a floating-point solver's convergence alone.

[`Haze/Theory.lean`](../Haze/Theory.lean) proves properties of the definitions the checker
executes, using only Lean's standard axioms. These include the lattice laws for latent-grade
inference and laws for the fuzzy connectives: commutativity, units, the bound by `min`, and
De Morgan duality for the Gödel and Łukasiewicz connectives. These proofs do not establish
correctness of the entire checker.

The [test suite](../tests/README.md) compares every `.hz` file in [`tests`](../tests) and
[`examples`](../examples) with its expected output. Hand-checked results include 2/3 for
Monty Hall, a posterior of 19/118 after a positive medical test, a necessity and possibility
pair, a Łukasiewicz implication, a 0.19³ probability of giving up after three failed attempts,
a stale-read risk of 0.128, and a root-cause posterior of 567/955.
[`scripts/verify_gallery.py`](../scripts/verify_gallery.py) also compares the models in
[`examples/Gallery`](../examples/Gallery) with independent calculations.
[`tests/systems_and_conditioning.hz`](../tests/systems_and_conditioning.hz) exercises the state
reductions, including a dependency chain long enough to expose a closure that stops early.

## References

- Didier Dubois and Henri Prade. *Possibility Theory: An Approach to Computerized Processing of
  Uncertainty* (1988).
- Glenn Shafer. *A Mathematical Theory of Evidence* (1976).
- Christel Baier and Joost-Pieter Katoen. *Principles of Model Checking* (2008).
- Leonardo de Moura and Sebastian Ullrich. "The Lean 4 Theorem Prover and Programming Language"
  (2021).
