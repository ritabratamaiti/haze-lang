# Check a reliability target with your agent

Ask your coding agent to check a 99% delivery target for a client with two attempts. Each
attempt on its own succeeds 90% of the time. The answer depends on what happens on retry:
does it get a fresh chance, or do both attempts need the same connection? Check both models:

```haze
def independent() : Bool := if flip(0.9) then true else flip(0.9)
def shared() : Bool := let connected := flip(0.9) in connected or connected
#prob independent()
#prob shared()
```

`independent()` misses only if both flips fail: 0.1 × 0.1 = 0.01. Its delivery probability
is `99/100`, exactly the target. `shared()` draws `connected` once and uses that value for
both attempts. Its probability stays at `9/10`. To choose between those answers, find out
what the implementation reuses on a retry. The two models don't supply weights for an average.

## Give the agent a way to check

Install the [Haze checker](Installation.md), save the program as `model.hz`, and have the
agent run `haze --json model.hz`. Each diagnostic is a separate JSON record. This works
without an MCP client. The [Haze Skills release](https://github.com/ritabratamaiti/haze-skills/releases/tag/v0.1.0)
includes instructions for writing `.hz` files, reading results, and generating regression tests.

If you use [Haze MCP](https://github.com/ritabratamaiti/haze-mcp), pass the complete program
to `haze_check` in its `source` argument. Ask for the output and the assumption behind each
probability. If the checker rejects a requirement, keep the threshold and report the failing
case. If the agent couldn't run the checker, it should say so instead of reporting a verdict.

## Keep the result with the code

Put a comment such as `haze: models/delivery.hz` next to the retry policy.
[Haze Agent Hooks](https://github.com/ritabratamaiti/haze-agent-hooks) can remind the agent
to rerun that file when the policy changes. To check the model on changes made without an
agent, use [Set up Haze](https://github.com/ritabratamaiti/setup-haze) in GitHub Actions.

[Haze Oracle](https://github.com/ritabratamaiti/haze-oracle) compares alternative models
and identifies evidence that would distinguish them. Its three-reviewer example asks a
related question: are the reviewers' judgments independent?
