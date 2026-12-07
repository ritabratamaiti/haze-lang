# How Haze compares

Choose a tool by the question you need to answer. Haze checks a requirement on an executable
model with discrete events and uncertain input values. PRISM and Storm also handle continuous
time and nondeterministic choices. A proof assistant can establish a theorem for every size
of a system; an implementation test runs the actual code.

## A delivery policy with an estimated loss rate

Does a client with three chances to send a request meet a 99.99% delivery target? In
[the runnable Haze model](https://haze-lang.pages.dev/play/?example=rough-numbers), each send
can fail independently at the same fixed loss rate. At 2% loss, delivery succeeds with
probability 0.999992, above target. At 5% loss, the probability falls to 0.999875, below target.

If the rate is an estimate, list the candidate rates and assign a possibility to each.
Haze reports the delivery probability at each rate and combines the results into a lower
bound (*belief*) and an upper bound (*plausibility*). The claim here requires a minimum, so
Haze compares the belief, about 0.999759, with 0.9999 and rejects it. The output also shows
three lost sends at 5% loss. The trace explains one failure; the bound includes all modeled runs.

## PRISM and Storm

Haze, [PRISM](https://www.prismmodelchecker.org/), and [Storm](https://www.stormchecker.org/)
can all answer probability questions about discrete-time Markov chains. On 26 properties
from PRISM's die, ring, and leader-election models, Haze returned **21 exact reference
fractions and five certified intervals** enclosing the corresponding reference fractions.
The [results and reproduction commands](Benchmarks.md) identify the models, properties,
and engines used to compare numerical answers.

For unknown rates, [PRISM's parametric checks](https://www.prismmodelchecker.org/manual/RunningPRISM/ParametricModelChecking/)
can return a rational function of the rate, and its [interval models](https://www.prismmodelchecker.org/manual/ModelTypes/UncertainModels/)
specify ranges for transition probabilities. [Storm](https://www.stormchecker.org/documentation/usage/running-storm-on-parametric-models.html)
can compute a solution function or verify a region of parameter values. Haze takes a
[fuzzy parameter](Fuzzy-Parameters.md): a finite list of rates and the support for each
estimate. For example, a possibility of 0.5 for the 5% rate doesn't mean half the requests
use that rate. Haze checks all three attempts at 5% when it evaluates that assignment.

| Feature | Haze | PRISM and Storm |
|---|---|---|
| Model | Discrete-time steps written with assignments, conditionals and assertions. Each parameter assignment defines a Markov chain. | Both support discrete- and continuous-time Markov chains and Markov decision processes. [PRISM](https://www.prismmodelchecker.org/manual/) also supports probabilistic timed automata and partially observable models; [Storm](https://www.stormchecker.org/documentation/background/models.html) also supports Markov automata. |
| Property | A state property or one temporal operator: `after[k]`, `always` or `eventually`. The latter two can be bounded or unbounded. `given` conditions a state or `after[k]` property. `#expect` includes expected steps to a condition. | Temporal logics including PCTL, CSL and LTL, and reward queries. The available properties depend on the model type and engine. |
| State space | Tracks configurations explicitly. Merges equal configurations and drops variables that can't affect the property. | Both have explicit and symbolic engines. A symbolic engine can represent sets of states and transitions with a decision diagram. |
| Arithmetic | Rational arithmetic. For unbounded checks, Haze solves components of up to 120 states exactly. For larger components it proposes bounds numerically and checks them in rational arithmetic. | Numerical and exact modes. The cross-check records both the default and exact-engine results. |

For a bounded check, Haze has a [limit of 2 million distinct configurations per step](Language-Reference.md#limits).
An unbounded check starts with a budget of 100,000 states; `explore` changes that budget.
Behavior beyond the explored states counts as unknown. You can't nest temporal operators,
write a general `until` property, or define a separate reward structure in Haze.

For a bounded system property, `#tests` lists runs in probability order. It reports their
cumulative probability and the random decisions to replay, and includes failing examples
when it finds them. With fuzzy rates, replay uses an assignment with the highest possibility.
In the [payment client test](../examples/Conformance/README.md), a scripted network loses a
reply after the server charges the card. Replaying the retry in Python distinguishes a
server that recognizes the same payment from one that charges twice.

## Lean

In Lean you can state and prove a theorem for every replica count `N`. A Haze check takes a
particular model and computes a result without a proof script. On a three-replica model,
`always[6]` checks through step six and `always` checks without a time horizon. Both results
apply to the three-replica model; a different replica count defines a different check.

Haze uses [Lean 4](https://lean-lang.org/) as its implementation language. Its kernel
rechecks the types and grades from the elaborator. The Lean proofs cover the grade lattice
and laws of the fuzzy connectives. [Trust and testing](Design.md#trust-and-testing)
distinguishes those proofs from numerical certificates and independent tests.

## Probabilistic programming languages

[Stan](https://mc-stan.org/) and [PyMC](https://www.pymc.io/) fit statistical models to data
and infer distributions over parameters. [Dice](https://github.com/SHoltzen/dice) and
[PSI](https://psisolver.org/) also support exact inference for discrete programs. Haze's
`observe` conditions a discrete model on evidence. If you have a distribution for the rate,
use an `input` to draw it once per world. If you have a fixed but uncertain rate, use a
`param` to list its candidate values. The released checker works with discrete distributions
and can check a requirement after a sequence of system steps in the same file.

## Testing tools

Hypothesis and QuickCheck generate inputs and run the implementation. A simulation estimates
a probability by counting outcomes in a sample. Haze computes from the model's transitions:
a rare branch contributes its probability without having to appear in a sample. To check a
discrepancy in code, replay the relevant input or sequence of decisions on the implementation.
The reports in [Found with Haze](../examples/Found/README.md) pair their models with
reproductions against the libraries they describe.

## Summary

To see which loss estimates change the delivery verdict, edit the candidate rates in the
[playground](https://haze-lang.pages.dev/play/?example=rough-numbers) and rerun the claim.
To check `charges <= 1` on a client, follow the [conformance example](../examples/Conformance/README.md)
from the model to the Python test.
