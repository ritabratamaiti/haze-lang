# Checking Haze against PRISM and Storm

This benchmark checks the numerical answers from Haze against independently computed
reference values. It uses the same starting states and questions in each checker.
Across 13 discrete-time model instances from [PRISM](https://www.prismmodelchecker.org/),
Haze returned the exact reference fraction for 21 of 26 properties. For the other five, it
returned certified intervals that enclosed the reference value. Each interval's width was
less than 10⁻¹¹ times that value. The reference fractions come from the exact engines of
[Storm](https://www.stormchecker.org/) and PRISM.

## The models

[`bench/prism/gen.py`](../bench/prism/gen.py) translates three families of PRISM examples.
The [generated Haze models](../bench/prism/models) include the two queries for each instance:

- **Knuth and Yao's die** (`simple/dice`): the probability of rolling a 6, and the expected
  number of coin flips per roll.
- **Herman's self-stabilizing ring** (`dtmcs/herman`), with 3, 5, 7, or 9 processes: the
  probability of reaching a stable state within 10 steps and the expected number of steps to
  stabilize. PRISM's example allows any initial state. For this comparison, all three tools
  start in the same state, with every process holding a token.
- **Itai and Rodeh's synchronous leader election** (`dtmcs/leader_sync`) with 3 to 6 processes,
  each choosing from 2 or 4 values: the probability of electing a leader in the first round and
  the expected number of rounds until election. A round in both models takes one pick,
  N − 1 reads, and one decision.

The runs used Haze 0.1.0, PRISM 4.11 (default and `-exact`), and Storm 2.0.0 (default and
`--exact`).

## Results

The **Exact value** column uses Storm's `--exact` result where available and PRISM's `-exact`
result otherwise. **(same)** means the fractions agree, even where the table abbreviates a long
fraction with `≈`. A **certified to ±** entry gives a midpoint and a half-width relative
to that midpoint, both rounded for display. The two error columns compare each tool's printed
default-mode answer with the exact reference.

| Model | Property | Exact value | Haze | PRISM error | Storm error |
|---|---|---|---|---|---|
| Knuth-Yao die | probability of a 6 | 1/6 | 1/6 (same) | 1e-06 | 2e-10 |
| Knuth-Yao die | expected coin flips | 11/3 | 11/3 (same) | 4e-07 | 9e-11 |
| Herman N = 3 | stable within 10 steps | 1048575/1048576 | 1048575/1048576 (same) | 0 | 3e-11 |
| Herman N = 3 | expected steps to stabilize | 4/3 | 4/3 (same) | 4e-08 | 3e-10 |
| Herman N = 5 | stable within 10 steps | ≈0.9855737686 | ≈0.9855737686 (same) | 0 | 2e-11 |
| Herman N = 5 | expected steps to stabilize | 44/15 | 44/15 (same) | 1e-06 | 5e-10 |
| Herman N = 7 | stable within 10 steps | ≈0.875709787 | ≈0.875709787 (same) | 0 | 6e-11 |
| Herman N = 7 | expected steps to stabilize | 130472/23751 | 130472/23751 (same) | 4e-06 | 1e-08 |
| Herman N = 9 | stable within 10 steps | ≈0.7083375943 | ≈0.7083375943 (same) | 5e-16 | 4e-11 |
| Herman N = 9 | expected steps to stabilize | ≈8.921607607 | 8.921607607, certified to ±1e-12 | 6e-06 | 6e-09 |
| Leader election N = 3, K = 2 | leader in the first round | 3/4 | 3/4 (same) | 0 | 0 |
| Leader election N = 3, K = 2 | expected rounds | 4/3 | 4/3 (same) | 2e-07 | 3e-10 |
| Leader election N = 3, K = 4 | leader in the first round | 15/16 | 15/16 (same) | 0 | 0 |
| Leader election N = 3, K = 4 | expected rounds | 16/15 | 16/15 (same) | 6e-08 | 3e-10 |
| Leader election N = 4, K = 2 | leader in the first round | 1/2 | 1/2 (same) | 0 | 0 |
| Leader election N = 4, K = 2 | expected rounds | 2 | 2 (same) | 1e-06 | 0 |
| Leader election N = 4, K = 4 | leader in the first round | 27/32 | 27/32 (same) | 0 | 0 |
| Leader election N = 4, K = 4 | expected rounds | 32/27 | 1.185185185, certified to ±4e-13 | 6e-08 | 2e-10 |
| Leader election N = 5, K = 2 | leader in the first round | 5/16 | 5/16 (same) | 0 | 0 |
| Leader election N = 5, K = 2 | expected rounds | 16/5 | 16/5 (same) | 2e-06 | 0 |
| Leader election N = 5, K = 4 | leader in the first round | 225/256 | 225/256 (same) | 0 | 0 |
| Leader election N = 5, K = 4 | expected rounds | 256/225 | 1.137777778, certified to ±3e-13 | 5e-08 | 2e-10 |
| Leader election N = 6, K = 2 | leader in the first round | 3/16 | 3/16 (same) | 0 | 0 |
| Leader election N = 6, K = 2 | expected rounds | 16/3 | 5.333333333, certified to ±4e-12 | 4e-06 | 6e-11 |
| Leader election N = 6, K = 4 | leader in the first round | 429/512 | 429/512 (same) | 0 | 0 |
| Leader election N = 6, K = 4 | expected rounds | 512/429 | 1.193473193, certified to ±4e-13 | 8e-08 | 4e-10 |

All five intervals are for unbounded expected times: one on Herman's nine-process ring and
four on the larger leader elections. Those checks include strongly connected components with
more than 120 states. Haze uses floating point to propose bounds for those components, then
checks the bounds with rational arithmetic. For example, the exact expectation in the last
row is 512/429 rounds. Haze returned an interval around that fraction.

Read the errors as relative differences in the printed numbers. PRISM 4.11's default relative
convergence tolerance of 10⁻⁶ tells the solver when to stop; it doesn't guarantee that
relative error. Storm 2.0.0 prints ten significant digits by default, so rounding can affect
its column. PRISM's `-exact` engine in this benchmark doesn't handle step-bounded properties
such as `F<=10`.

For questions about model size, the [language reference](Language-Reference.md#limits) gives Haze's exploration budgets;
[How Haze compares](Comparison.md#prism-and-storm) describes the model types and results.

## Reproducing

Run these commands from the repository root on Linux. You'll need the Haze binary, an
unpacked PRISM 4.11 distribution and Java to run it, and Docker for Storm. The container
mounts the benchmark's work directory at `/work`:

```sh
python3 bench/prism/gen.py
docker run -d --name storm -v ~/hazebench/work:/work movesrwth/storm:stable sleep infinity
python3 bench/prism/run.py path/to/haze path/to/prism-4.11-linux64-x86 --storm storm
python3 bench/prism/summarize.py
```

The Docker command uses the `stable` tag. Check the image version if you need the same
Storm 2.0.0 run. `run.py` writes [`bench/prism/results.json`](../bench/prism/results.json),
including Haze's unrounded rational endpoints. `summarize.py` reads that file and prints the table.
