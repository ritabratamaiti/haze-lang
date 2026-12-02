---
title: Checking a payment retry with a coding agent
date: 2026-12-02
author: Ritabrata Maiti
summary: A client times out after the server charges the card. In a three-attempt model with 10% message loss, the chance of a second charge is 9.72%.
image: blog/images/agent-retry.png
---
# Checking a payment retry with a coding agent

A checkout test sees a receipt on the second attempt and passes. It didn't count the charges. If the first request reached the server and only the reply went missing, the second receipt can correspond to a second charge.

In the [payment model](https://haze-lang.pages.dev/), the client gets three attempts. Each request and each reply has an independent 10% chance of getting lost. Under those assumptions the chance of more than one charge is `243/2500`, or 9.72%. If the server recognizes the original payment key, the retry adds no charge. The zero on the screen belongs to that version of the model.

![Haze's payment model with the loss slider and the exact double-charge result](https://haze-lang.pages.dev/blog/images/agent-retry.png)

## What to give the agent

Start with delivery alone. Tell the agent that each of two attempts succeeds 90% of the time and that the target is 99%. There are two ways to write those instructions. One draws again on a retry; the other checks the same connection twice:

```haze
def independent() : Bool := if flip(0.9) then true else flip(0.9)
def shared() : Bool := let connected := flip(0.9) in connected or connected
#prob independent()
#prob shared()
```

The first returns `99/100`: both attempts have to fail for delivery to fail. The second returns `9/10`: another attempt can't restore the connection. Ask the agent where the implementation opens the connection before accepting either answer.

The agent can run `haze --json model.hz` in a terminal or pass the same source to [Haze MCP](https://github.com/ritabratamaiti/haze-mcp). [Haze Skills](https://github.com/ritabratamaiti/haze-skills) supplies the modeling instructions. To keep the model with the code after the session ends, link it in an [edit hook](https://github.com/ritabratamaiti/haze-agent-hooks) or run it in [CI](https://github.com/ritabratamaiti/setup-haze).

## Where a check led to a change

The go-retry documentation described Fibonacci waits of `1, 1, 2, 3`. The implementation started `1, 2, 3, 5`. The [report](https://github.com/sethvargo/go-retry/issues/54) includes the package reproduction. The maintainer wrote [the fix](https://github.com/sethvargo/go-retry/pull/55) and shipped it in [v0.6.0](https://github.com/sethvargo/go-retry/releases/tag/v0.6.0).

BackON had a different Fibonacci problem. Once the delay had grown to 5.5 seconds, a 100 ms minimum still limited the amount of jitter the old implementation could add. The docs said it should scale with the current delay. The maintainer's [PR #256](https://github.com/Xuanwo/backon/pull/256) fixes [the report](https://github.com/Xuanwo/backon/issues/252); [v1.7.0](https://github.com/Xuanwo/backon/releases/tag/v1.7.0) includes it. In both cases the model was an argument worth checking against the implementation. It wasn't a substitute for doing that check.

## Forecasts you can run again

[Haze Oracle](https://github.com/ritabratamaiti/haze-oracle) asks agents for executable explanations instead of a vote on the answer. Its three-reviewer example keeps two models that agree on every reviewer's on-time rate but disagree about whether a release target is met. Its bikeshare example lets you inspect every forecast and compare it with real outcomes, including the competing model that beat Oracle.

The [agent quickstart](https://haze-lang.pages.dev/docs/agents/) uses the two delivery functions above. The [project directory](https://haze-lang.pages.dev/made-with-haze/) lists their runners and releases.
