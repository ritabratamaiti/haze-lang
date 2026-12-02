# Check a reliability target with your agent

Give your coding agent a question with a testable answer: “We get two attempts. Each has a 90% chance of delivery. Do we meet our 99% target?” Before writing the model, the agent needs one more fact: do the two attempts fail independently, or do they use the same unavailable connection?

```haze
def independent() : Bool := if flip(0.9) then true else flip(0.9)
def shared() : Bool := let connected := flip(0.9) in connected or connected
#prob independent()
#prob shared()
```

Haze returns `99/100` and `9/10`. The target holds in the first model and fails in the second. There is no reason to average the answers without evidence about which connection the code uses.

## Give the agent a way to check

Install the [Haze checker](Installation.md). The [Haze Skills release](https://github.com/ritabratamaiti/haze-skills/releases/tag/v0.1.0) teaches an agent to write `.hz` files, read the checker output and generate regression tests. No MCP client is required: `haze --json model.hz` gives the agent one record per diagnostic.

If your client supports MCP, install [Haze MCP](https://github.com/ritabratamaiti/haze-mcp). Give its `haze_check` tool the complete program as the `source` argument. A rejected requirement is a result worth showing; a missing checker is not a result. Have the agent report the failing case before changing any threshold.

## Keep the result with the code

A comment such as `haze: models/delivery.hz` links the policy to its model. [Haze Agent Hooks](https://github.com/ritabratamaiti/haze-agent-hooks) can remind the agent to recheck it after an edit. [Set up Haze](https://github.com/ritabratamaiti/setup-haze) checks the model in GitHub Actions even when nobody uses an agent.

For decisions where the missing fact matters more than another test, [Haze Oracle](https://github.com/ritabratamaiti/haze-oracle) runs alternative mechanisms and identifies evidence that could distinguish them. Its three-reviewer example makes the same independence distinction as the delivery model above.
