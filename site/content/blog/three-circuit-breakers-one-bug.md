---
title: Late results in three circuit breakers
date: 2026-11-23
order: 1
author: Ritabrata Maiti
summary: A call can finish after the circuit breaker that admitted it has changed state. Tests of three libraries found that a later trial could inherit the wrong result or permit.
---
# Late results in three circuit breakers

A circuit breaker uses a few trial calls to decide whether a service has recovered.
One successful response looks like good news. But if it came from a request admitted
*before* the recovery trial began, what did it establish about the trial?

Of the five implementations I examined, three had a problem accounting for calls across
state changes. The reports are [failsafe-go #148](https://github.com/failsafe-go/failsafe-go/issues/148),
[resilience4j #2602](https://github.com/resilience4j/resilience4j/issues/2602) and
[pybreaker #113](https://github.com/danielfm/pybreaker/issues/113). The effects were not identical.

## What goes wrong

| Version tested | Observation |
|---|---|
| failsafe-go 0.9.8 | Three trials ran together with a limit of two. The breaker could also close after one genuine trial success instead of two. |
| resilience4j 2.4.0 | Two test calls held permits at the same time with the limit set to one. |
| pybreaker 1.4.1 | The context-manager and generator paths allowed overlapping trials. A late success could reverse the effect of a failed trial. |

The number of *finished* calls isn't enough to explain these results. The breaker also
needs to know which calls it admitted as part of the current trial.

## Why the test suites pass

A sequence of completed calls never leaves an older result outstanding. That makes a
difference to what the tests can establish. In pybreaker the ordinary `call()` path also
holds a lock for the duration of the call; a test of that path tells us little about the
context manager.

## The model

The failsafe-go model keeps separate counts for calls holding a current trial permit and
other calls still running. Its two requirements are easier to read with those counts in mind:

```haze
theorem trials_within_capacity : Breaker(false) |= always trial <= capacity
theorem closes_on_own_trials : Breaker(false) |= always not closed_early
```

In the first counterexample, `trial` is 3 with capacity 2. In the second, the breaker
is closed with `successes = 2`, but `trial_successes = 1`. The missing success belongs
to an older call. Haze's scheduler gives each possible ordering a chance to occur, so
these are reachability results. The probabilities in the model do not estimate how
often a production service encounters either state.

## Checking each library directly

With failsafe-go I saw the accounting discrepancy in 200 of 200 deterministic runs and
150 of 150 runs through the executor. The resilience4j checks distinguished the extra
permit from a separate question about whether late successes *ought* to count. Two
outside developers subsequently reported reproducing the permit behavior, on
[master](https://github.com/resilience4j/resilience4j/issues/2602#issuecomment-7152910663)
and on [2.4.0](https://github.com/resilience4j/resilience4j/issues/2602#issuecomment-7202927449).
In pybreaker the context-manager result repeated in 60 of 60 runs. These are counts
from particular tests, not independent samples of service traffic.

## The fix

One design records the breaker's generation at admission and settles the call against
that generation. [gobreaker](https://github.com/sony/gobreaker) already keeps such a
counter. In the corresponding model, all three properties hold across 61 states.
Which API should carry that information is a separate implementation decision; a
boolean permission result alone doesn't identify the issuing generation.

```haze
theorem trials_within_capacity_fixed : Breaker(true) |= always trial <= capacity
theorem closes_on_own_trials_fixed : Breaker(true) |= always not closed_early
theorem reopens_on_own_trials_fixed : Breaker(true) |= always not reopened_by_other
```

## Running the models

The [model directory](https://github.com/ritabratamaiti/haze-lang/tree/main/examples/Found)
contains the assumptions, affected versions and source references. This was part of the
[32-library comparison](https://haze-lang.pages.dev/blog/checking-32-libraries/).
