# FAQ

## Is Haze ready to use?

Version 0.1 is an experimental release. You can edit and check a model in the
[browser](https://haze-lang.pages.dev/play/), run the checker in [CI](CI.md), or replay
generated runs against an implementation. The [conformance example](../examples/Conformance/README.md)
runs locally with Python and the `haze` binary. Pin the checker version in CI; the language
may change between releases. There is a browser editor but no IDE extension in this release.

## Should I use Haze or PRISM?

In Haze, the [three-send example](https://haze-lang.pages.dev/play/?example=rough-numbers)
checks a 99.99% delivery target without assuming the loss rate is known exactly. It reports
the probability at each candidate rate, checks the belief bound and shows a failure at 5%
loss. Haze models discrete steps. If your question depends on continuous time, a
nondeterministic choice, or a reward structure, those are distinctions that PRISM and Storm
support and Haze doesn't. The [comparison](Comparison.md#prism-and-storm) describes the
supported properties and links the results for models checked with all three tools.

## Why fuzzy parameters and not a prior distribution?

Use a prior if you want to weight each candidate rate by its probability. In Haze, declare
that rate as an `input`: each world draws one rate, and later references in that world use
the same value. Here `#prob lost` averages the loss probabilities with the three prior weights:

```haze
input loss : Num ~ {0.01: 0.3, 0.02: 0.5, 0.05: 0.2}
input lost : Bool ~ flip(loss)
#prob lost
```

Use a fuzzy parameter if you can say which rates fit the evidence but can't assign them
probabilities. The checker reports belief and plausibility rather than a prior-weighted
average. Compare the rows by rate to see which estimates explain a gap between the bounds.
[Fuzzy parameters](Fuzzy-Parameters.md) works through that calculation.

## Does a Haze theorem prove my system correct?

An accepted theorem establishes the stated property for the model and its possible parameter values.
If the model has three replicas and the property says `always[6]`, the result covers those
replicas through step six. With `always` and no bound, the property covers runs of any length
for that same model. [Testing real code](../examples/Conformance/README.md) checks the
separate question of whether an implementation behaves like the model.

Lean proofs cover parts of the checker's foundations, including the grade lattice and fuzzy
connectives. The checker as a whole is not formally verified.
[Trust and testing](Design.md#trust-and-testing) describes the evidence.

## Why exact fractions?

Suppose the threshold is 0.999 and the result is 0.9989999. Rounding the result to three
decimal places would make it look like a pass. Haze compares the rational values before
formatting them, so the claim fails. The fractions also let you reproduce an answer by hand.

Large numerators and denominators take longer to compute with. Many example models take a
second or two. The chip yield example in the gallery uses repeated binomial calculations and
can take several seconds natively and considerably longer in the browser.

## What does "unknown" mean in a result?

An outcome is unknown if, for example, a function runs out of fuel or an unbounded check
stops before exploring what follows a state. For a probability, Haze allows for failure in
the lower bound and success in the upper bound. Raise `--fuel` for call depth or `explore`
for state exploration. The interval narrows if the extra work resolves enough unknown
probability; a larger budget doesn't guarantee an exact result.

## How large can a model be?

For a bounded property, the limit is 2 million distinct configurations per step after Haze
merges equal configurations and drops state that cannot affect the answer. Unbounded properties
explore up to 100,000 states by default. Set `explore N` to change that budget; if it is
exhausted, the result accounts for unexplored behavior as unknown. The output reports
`states/step` or `reachable states` for the property you checked.
[Limits](Language-Reference.md#limits) lists the other bounds.

## Does the playground send my code to a server?

No. The static site runs a WebAssembly build of the same Lean checker as the `haze` command.
Checking a model doesn't upload it. A share link contains the model in the link itself, so
anyone you give the link to can read it.

## Why is it written in Lean?

The same Lean implementation supplies exact rational arithmetic for the native and WebAssembly
builds. Lean is also a proof assistant; Haze uses it to prove laws used by its type checker and
evaluator. As in Lean, the kernel checks the elaborator's output rather than trusting its type
judgments. [Design and semantics](Design.md#starting-from-lean) maps the parts of the two systems.

## Can I use Haze at work?

Yes, including for internal use at a company. The [Functional Source License](https://github.com/ritabratamaiti/haze-lang/blob/main/LICENSE.md)
(FSL-1.1-ALv2) permits use, modification, and redistribution for noncompeting purposes, including
commercial work. You can't offer Haze or a derivative as a competing commercial product or
service. The license defines competing use, including substitutes and offerings with
substantially similar functionality. Each release becomes available under the Apache License
2.0 two years after publication.

The FSL isn't an open-source license by the Open Source Initiative's definition, because of that
one restriction. For a license that covers other uses, email ritabratamaiti@gmail.com.

## How can I contribute?

For a bug report, example, or proposed fix, start with [CONTRIBUTING.md](https://github.com/ritabratamaiti/haze-lang/blob/main/CONTRIBUTING.md).
It explains how to propose a change, test it, and agree to the contributor license agreement
before a pull request merges.
