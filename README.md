<a id="haze-verifying-software-with-uncertain-outcomes"></a>

# <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/icon-dark.svg"><img src="docs/images/icon-light.svg" alt="" width="34" height="34"></picture> Haze

Haze is a modeling language for checking reliability requirements. Describe how a system behaves,
which events happen by chance, and which inputs are estimates. Haze computes probabilities or
bounds from those rules. A counterexample shows the sequence of events behind a failed requirement.

[Write your first model](docs/Getting-Started.md) · [Install Haze](#install) ·
[Check a model with a coding agent](docs/Agent-Quickstart.md)

## Worked example: a checkout without a receipt

Take a checkout that retries a payment. If the bank charges the card but its reply gets lost, the
next request can charge the card again. In the [interactive checkout](https://haze-lang.pages.dev/#retry-heading),
each request and reply has an independent 10% chance of getting lost. With at most three attempts,
the chance of a repeat charge is **9.72%** (`243/2500`). Tell the bank to recognize the same purchase
reference on every attempt and that probability drops to **zero**. The loss rate hasn't changed.

[Follow the payment from timeout to second charge](https://haze-lang.pages.dev/demo/).

<a id="example"></a>

## What if the loss rate is only an estimate?

A service can have evidence for several failure rates. Haze represents the support for each rate
separately from the random events that use it. In this delivery model, the client gets three
tries and promises 99.99% delivery. A 2% loss rate has the strongest support; 5% is also plausible.

```haze
param loss : Num ~= {0.01: 0.6, 0.02: 1, 0.05: 0.5, 0.1: 0.2}

input lost1 : Bool ~ flip(loss)
input lost2 : Bool ~ flip(loss)
input lost3 : Bool ~ flip(loss)

claim delivered : not (lost1 and lost2 and lost3) with prob >= 0.9999
#prob lost1 and lost2 and lost3
```

In `0.05: 0.5`, the first number is the loss rate and the second is the support for that
estimate. Haze checks three independent sends at **each fixed rate**. Two rows explain why
the choice matters:

| Loss per send | Chance all three are lost | Chance of delivery |
|---|---:|---:|
| 2% | 1/125,000 | 99.9992% |
| 5% | 1/8,000 | 99.9875% |

With all four estimates, the lower bound for delivery is `0.9997585`, below `0.9999`.
[Run this model](https://haze-lang.pages.dev/play/?example=rough-numbers), change the target to
`0.999`, and run it again. The claim now passes. Locally, save the block as `delivery.hz` and
run `haze delivery.hz`. The original rejected claim gives exit code 1; the lower target gives 0.

<a id="learn-haze"></a>

## From a model to a failing test

The [payment model](examples/payments_retry.hz) asks two different questions: is delivery likely
enough, and can the server **ever** charge twice? The naive client meets its delivery target but
fails the second check. Haze reports the step, the loss rate, and the charge count on a failing run.

To test the implementation, the [payment conformance harness](examples/Conformance/README.md)
replays losses against a Python client and compares its outcomes with Haze's. `#tests` gives
you runs in probability order and reports how much probability your test suite covers.

[![A payment moving through the retry model](docs/images/demo.gif)](https://haze-lang.pages.dev/#retry-heading)

## Where the results have been checked

- **Against other checkers.** On 13 discrete-time model instances from PRISM, Haze returned the exact
  reference fraction for 21 of 26 properties. For the other five it returned certified intervals
  containing the reference values. The [PRISM and Storm comparison](docs/Benchmarks.md) includes
  the models, commands, and exact-engine answers used as references.
- **Against released libraries.** Four Fibonacci waits in go-retry took 11 seconds where the
  documented sequence gave seven. BackON's Fibonacci delays grew while their jitter stayed tied
  to the minimum delay. The upstream maintainers wrote [go-retry #55](https://github.com/sethvargo/go-retry/pull/55)
  and [BackON #256](https://github.com/Xuanwo/backon/pull/256). The fixes shipped in
  [v0.6.0](https://github.com/sethvargo/go-retry/releases/tag/v0.6.0) and
  [v1.7.0](https://github.com/Xuanwo/backon/releases/tag/v1.7.0), respectively.
  [Models and issue links for all 17 reports](examples/Found/README.md).

## Install

The release includes binaries for x86-64 Linux, Apple silicon macOS, and x86-64 Windows.
The installers check the downloaded archive against the published release checksums.

Linux or macOS:

```sh
curl -sSfL https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.sh | sh
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.ps1 | iex
```

For CI, pin the release. `haze --json delivery.hz` writes one diagnostic per line, so a script or
agent can read the failing requirement without parsing terminal text. The [CI guide](docs/CI.md)
and [Made with Haze](https://haze-lang.pages.dev/made-with-haze/) cover the GitHub Action,
MCP server, agent skills and edit hooks. [Haze Oracle](https://github.com/ritabratamaiti/haze-oracle)
uses Haze programs to forecast events and identify the assumptions that change a decision.

The [installation guide](docs/Installation.md) also covers Docker, manual downloads and source builds.
Without a local installation, use the [browser playground](https://haze-lang.pages.dev/play/),
[Colab notebook](https://colab.research.google.com/github/ritabratamaiti/haze-lang/blob/main/notebooks/try_haze.ipynb),
[Binder](https://mybinder.org/v2/gh/ritabratamaiti/haze-lang/main?labpath=notebooks%2Ftry_haze.ipynb),
or [Codespaces](https://codespaces.new/ritabratamaiti/haze-lang).

## Build

Haze is implemented in Lean 4. The elaborator translates a model to a small core; a separate
kernel rechecks its types and its dependence on randomness or uncertain inputs.
[Design and trust](docs/Design.md#trust-and-testing) describes which laws Lean proves and
how the numerical results are checked.

With [elan](https://github.com/leanprover/elan) installed, these commands use the version in
[`lean-toolchain`](lean-toolchain):

```sh
lake build
lake test
lake exe haze --version
```

## Documentation

Start with [a client that stops after three attempts](docs/Getting-Started.md) or work through
the [job worker tutorial](examples/Tutorial/JobWorker.hz) alongside its
[expected output](examples/Tutorial/JobWorker.expected). The [model gallery](https://haze-lang.pages.dev/gallery/)
has complete examples, including quorum reads, staged rollouts, and queue occupancy.

- [Language reference](docs/Language-Reference.md), [fuzzy parameters](docs/Fuzzy-Parameters.md), [reading a result](docs/Reading-Results.md)
- [Command line and JSON](docs/Command-Line.md), [model types and limits](docs/Comparison.md), [FAQ](docs/FAQ.md)
- [WebAssembly build](wasm/README.md), [test suite](tests/README.md), [release notes](RELEASES.md), [releasing](docs/Releasing.md)
- [Contributing](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md), [security policy](SECURITY.md)

## License

Haze is source-available under [FSL-1.1-ALv2](LICENSE.md). You can use, modify and share it,
including commercially, subject to the license's restriction on competing uses. Each release
becomes available under Apache 2.0 two years after publication. For a commercial license that
covers other uses, email ritabratamaiti@gmail.com.

"Haze" and the Haze logo are trademarks of Ritabrata Maiti; see [TRADEMARKS.md](TRADEMARKS.md).

Copyright 2026 Ritabrata Maiti
