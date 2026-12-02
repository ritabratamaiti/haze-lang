---
title: Checking 32 resilience libraries against their own docs
date: 2026-11-23
order: 0
author: Ritabrata Maiti
summary: I compared the documented behavior of 32 libraries with their implementations. Seven discrepancies in six libraries survived a separate review and package-level checks.
---
# Checking 32 resilience libraries against their own docs

Four waits of one, one, two and three seconds take seven seconds. The version of go-retry
I tested waited one, two, three and five: eleven seconds before the fourth retry. It was an
unusually easy discrepancy to see. With random delays, the expected and observed behavior
can both look plausible in a single test.

I checked timing, capacity and sampling promises in 32 libraries. For each of the seven
reports below, there is both a [Haze model](https://github.com/ritabratamaiti/haze-lang/tree/main/examples/Found)
and a check against the package. The version matters: go-retry has since changed the timer.

## How I went about it

I started with a statement in a README or API reference that could be wrong. I read the code
that made the decision, wrote down its possible outcomes, and checked the statement against
that model. A failed claim wasn't enough to file an issue. The same behavior had to show up
in the released package.

A separate review compared each model with the source, checked old issues and reran the
examples on a clean install. It corrected figures, dropped a proposed resilience4j fix,
narrowed the failsafe-go claim and identified a second affected path in pybreaker.

## Where docs and code disagree

| library | documented | observed | issue |
|---|---|---|---|
| [bloom-filters](https://github.com/Callidon/bloom-filters) (npm) | `PartitionedBloomFilter.create(n, p)` gives false positive rate `p` | can't go below about `0.5 / n`: asking for 1e-4 with 1,000 items gives 6.4e-4 | [#133](https://github.com/Callidon/bloom-filters/issues/133) |
| [failsafe-go](https://github.com/failsafe-go/failsafe-go) | half-open allows a configured number of trials, and they decide | older calls return permits they didn't take and count toward the decision | [#148](https://github.com/failsafe-go/failsafe-go/issues/148) |
| [resilience4j](https://github.com/resilience4j/resilience4j) | half-open permits `permittedNumberOfCallsInHalfOpenState` calls | an ignored exception from an older call adds a permit | [#2602](https://github.com/resilience4j/resilience4j/issues/2602) |
| [pybreaker](https://github.com/danielfm/pybreaker) | half-open lets the next call through, and a failed trial keeps it open | with `calling()`, several trials run, and a late success closes it after a failure | [#113](https://github.com/danielfm/pybreaker/issues/113) |
| [retry](https://github.com/tim-kos/node-retry) (npm) | the operation runs for at most `maxRetryTime` | the last wait isn't shortened, so an attempt can start well after the limit | [#102](https://github.com/tim-kos/node-retry/issues/102) |
| retry (npm) | with `randomize`, retry *i* waits `random * minTimeout * factor^i` | the waits are sorted, so with `factor: 1` the first is under 1.1s 65% of the time instead of 10% | [#103](https://github.com/tim-kos/node-retry/issues/103) |
| [go-retry](https://github.com/sethvargo/go-retry) | `NewFibonacci` waits 1, 1, 2, 3, so 4 retries take at most 7s | it waits 1, 2, 3, 5, so they take 11s | [#54](https://github.com/sethvargo/go-retry/issues/54) |

These are discrepancies in observable behavior, not reports of production outages.
The go-retry maintainer chose to change the code: [PR #55](https://github.com/sethvargo/go-retry/pull/55)
shipped in [v0.6.0](https://github.com/sethvargo/go-retry/releases/tag/v0.6.0). The node-retry
report distinguishes changing the distribution from documenting the one callers already get.

Two of them have longer write-ups:
[A Bloom filter that can't reach the error rate you ask for](https://haze-lang.pages.dev/blog/bloom-filter-error-rate-floor/)
and [Late results in three circuit breakers](https://haze-lang.pages.dev/blog/three-circuit-breakers-one-bug/).

## What held up

The review also produced checks I didn't file:

- **Trace sampling.** The ratio-based samplers in OpenTelemetry's Python, Go, JavaScript, Java,
  .NET, Rust, Ruby, C++ and PHP SDKs, and the collector's probabilistic sampler, keep the fraction
  they're configured for, apart from tiny rounding effects. Java takes `Math.abs` of a signed 64-bit
  value, which usually signals a bug, but here the count comes out exact.
- **Retry and backoff.** tenacity, urllib3, p-retry, cenkalti/backoff and avast/retry-go keep
  their waits inside the documented bounds and count attempts as documented. Where one can run past
  a deadline, its docs say so.
- **Load balancing.** grpc-go's weighted round robin, ring hash, least-request and random
  subsetting pick in the documented proportions, and mroth/weightedrand picks exactly.
- **Retry quotas.** The AWS SDK for Go v2 spends and refunds retry tokens as documented, and its
  adaptive rate limiting follows the reference implementation in botocore.
- **gobreaker** counts consecutive failures correctly in its rolling window, and it already tags
  each call with a generation number, which is exactly what the other three breakers are missing.

The table covers this first batch only. The [report index](https://github.com/ritabratamaiti/haze-lang/tree/main/examples/Found)
also includes later checks and links to the corresponding issues.

## A bug in Haze

Haze had one too. A property that read only some of a model's variables could fail with "expected
a number, got bool false". Haze leaves out variables that can't affect the property, but it still
evaluated conditions that read them. That's fixed in
[4953781](https://github.com/ritabratamaiti/haze-lang/commit/4953781) with a regression test.

## Running the models

The models are in [`examples/Found`](https://github.com/ritabratamaiti/haze-lang/tree/main/examples/Found).
Each one lists the source lines it describes, and where the fix belongs in the code rather than the
docs, the model includes it, so you can see the checks pass with it. They run as part of Haze's test suite. To run them
yourself, [install Haze](https://haze-lang.pages.dev/docs/installation/) and:

```
git clone https://github.com/ritabratamaiti/haze-lang
cd haze-lang/examples/Found
haze go_retry.hz
```

The rejected claim in `go_retry.hz` describes the earlier release. A newer package on your
machine should not reproduce that timer sequence.
