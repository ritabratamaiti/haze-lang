# Command line and JSON

Run `haze` on one or more `.hz` files. By default it prints query results, verdicts, and
diagnostics as text. [Reading results](Reading-Results.md) explains that output.

## Running haze

Usage: `haze [--fuel N] [--states N] [--json] FILE.hz...`

Haze checks each file separately. Declarations from one file aren't available in the next.

| Option | Effect |
|---|---|
| `--fuel N` | Allow `N` nested function calls (default: 1000). A call that runs out of fuel produces an unknown outcome. |
| `--states N` | Set the default state budget for unbounded checks (default: 100,000). An `explore` setting in the file can override it. |
| `--json` | Print one JSON object per message instead of text. |
| `--version` | Print the checker version and exit. No file is required. |

Exit status **0** means all files passed; **1** means at least one had an error. Status **2**
means the command received invalid arguments or couldn't read a file. For status 2, read
standard error for the reason, even when using `--json`.

## JSON output

Read each line of standard output as a separate JSON object, not as an element of a JSON
array. Every record has `file`, `line`, `column`, `severity`, and `message` (the diagnostic
text). For structured results, use `kind` to select the fields to read:

| `kind` | Fields |
|---|---|
| `theorem`, `claim` | `name`, `accepted`, `grade`, `belief`, `plausibility`, `branches`, `counterexample` |
| `prob` | `query`, `belief`, `plausibility`, `branches` |
| `expect` | `query`, `lower`, `upper`, `branches`. Each branch has `expectation` or, for `steps until`, `lower` and `upper`. An infinite endpoint is `null`. |
| `eval` | `query`, `branches`, each with a `distribution` of `value` and `probability` pairs |
| `check` | `query`, `type`, `grade` |
| `observe` | `query`, `evidence`, the probability of the evidence for each parameter assignment |
| `tests` | `query`, `parameters`, `covered`, `complete`, `failure_probability`, `runs`, `statistical` |

For `tests`, each run has a `probability`, a `suite` flag (one of the `n` most likely runs),
`degree`, `passes`, `inputs`, an `initial` state, and `steps`. To replay a step, use its
`choices` in order: each has a `what` label and a `value`. The step also records its number
and the resulting `state`.

The `statistical` plan gives the `parameters`, `failure_rate`, number of `runs`,
`allowed_failures`, `false_alarm`, and `power`. It is `null` if the modeled property never
fails or the checker can't size a test within its limit of 10 million runs.

Each entry in `branches` describes one assignment of fuzzy parameters: its `parameters`,
`possibility`, and, for a property, `lower` and `upper` bounds. A `counterexample` records the
`step`, `parameters`, `inputs`, and `state` of the witness described under
[Claims and theorems](Language-Reference.md#claims-and-theorems), along with its `mass`,
`degree`, and `crashed` flag. If there is no witness, the field is `null`.

Model probabilities and numeric values are rational strings such as `"2/3"`; Python's
`fractions.Fraction` reads them directly. Fields such as `line` and `allowed_failures` are
JSON integers. The statistical plan's `false_alarm` and `power` are floating-point estimates.
In distributions, Booleans are JSON Booleans, enumeration values are their names, and `null`
stands for an unknown outcome.
