---
title: Give your coding agent a retry policy to check
date: 2026-12-02
author: Ritabrata Maiti
summary: With three attempts and a 10% chance of losing each message, a payment retry can charge the customer more than once 9.72% of the time. Here is how to give an agent the model and check its answer.
image: blog/images/agent-retry.png
---
# Give your coding agent a retry policy to check

A server can charge a card and lose the reply. The client sees a timeout, just as it would if the request had never arrived. If an agent adds a retry to make the payment more reliable, an ordinary successful checkout won't tell it whether it also introduced a second charge.

[Run the payment model](https://haze-lang.pages.dev/). It gives the client three attempts. Each request and reply can be lost independently. At 10% message loss the chance of charging more than once is exactly `243/2500`. Switch on the idempotency key and check the same model again: it is zero. Those are answers about the specified protocol, not measured rates for a payment service.

![Haze's payment model with the loss slider and the exact double-charge result](https://haze-lang.pages.dev/blog/images/agent-retry.png)

## What to give the agent

The smallest useful instruction is a question with a bound. Ask the agent to check whether two attempts at 90% delivery meet a 99% target. Then tell it that both attempts use the same connection. Nothing about the individual success rate changed, but the answer should change:

```haze
def independent() : Bool := if flip(0.9) then true else flip(0.9)
def shared() : Bool := let connected := flip(0.9) in connected or connected
#prob independent()
#prob shared()
```

The first model returns `99/100`. The second returns `9/10`. If the agent can't tell from the code which one applies, that is the fact to investigate.

[Haze Skills](https://github.com/ritabratamaiti/haze-skills) teaches the agent to write and test the model. [Haze MCP](https://github.com/ritabratamaiti/haze-mcp) lets it call the checker directly. If you change the implementation a month later, an [edit hook](https://github.com/ritabratamaiti/haze-agent-hooks) can point back to the model, and a [GitHub Action](https://github.com/ritabratamaiti/setup-haze) can check it on the next pull request. You can install any one of these without the others.

## Where a check led to a change

The go-retry documentation described Fibonacci waits of `1, 1, 2, 3`. The implementation started `1, 2, 3, 5`. The [report](https://github.com/sethvargo/go-retry/issues/54) includes the package reproduction. The maintainer wrote [the fix](https://github.com/sethvargo/go-retry/pull/55) and shipped it in [v0.6.0](https://github.com/sethvargo/go-retry/releases/tag/v0.6.0).

BackON had a different Fibonacci problem. Once the delay had grown to 5.5 seconds, a 100 ms minimum still limited the amount of jitter the old implementation could add. The docs said it should scale with the current delay. The maintainer's [PR #256](https://github.com/Xuanwo/backon/pull/256) fixes [the report](https://github.com/Xuanwo/backon/issues/252); [v1.7.0](https://github.com/Xuanwo/backon/releases/tag/v1.7.0) includes it. In both cases the model was an argument worth checking against the implementation. It wasn't a substitute for doing that check.

## Forecasts you can run again

[Haze Oracle](https://github.com/ritabratamaiti/haze-oracle) asks agents for executable explanations instead of a vote on the answer. Its three-reviewer example keeps two models that agree on every reviewer's on-time rate but disagree about whether a release target is met. Its bikeshare example lets you inspect every forecast and compare it with real outcomes, including the competing model that beat Oracle.

The [Made with Haze directory](https://haze-lang.pages.dev/made-with-haze/) links each project to a runnable release. For the quickest start, [give the two-delivery model to your agent](https://haze-lang.pages.dev/docs/agents/).
