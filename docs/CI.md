# Haze in CI and scripts

To enforce a model requirement in CI, give `haze` the `.hz` files to check and use its exit
status to pass or fail the job. Add `--json` if another program needs the results.

## Exit status

| Status | Meaning |
|---|---|
| 0 | All files passed. |
| 1 | At least one file has an error, such as a rejected theorem, a claim that misses its bound, an impossible observation, or a type error. |
| 2 | The arguments are invalid or `haze` couldn't read a file. |

A valid `#prob` query or claim without a bound reports a value, even if that value is zero.
To fail the job when delivery drops below 99%, put the threshold in a claim. Use a theorem
for a requirement that must hold with certainty, such as charging at most once through step six:

```haze
claim delivered : Client |= eventually[6] phase == Done with prob >= 0.99
theorem single_charge : Client |= always[6] charges <= 1
```

## GitHub Actions

The action in the Haze repository downloads a release, verifies its checksum, and adds `haze`
to `PATH`. Give it a `files` pattern to check the matching files in the same step:

```yaml
jobs:
  models:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: ritabratamaiti/haze-lang@v0.1.0
        with:
          files: models/*.hz
```

A nonzero exit from `haze` fails the step. The action accepts these inputs:

| Input | Default | Meaning |
|---|---|---|
| `files` | none | Space-separated paths or glob patterns such as `models/*.hz`. Omit this input to install `haze` without running it. |
| `args` | none | Extra options for `haze`, such as `--json` or `--states 5000`. |
| `version` | `latest` | The release to install, such as `v0.1.0`. |
| `token` | `github.token` | The token used to download the release. |

The tag in `uses:` selects the action code. To pin the checker as well, set the `version`
input. The `version` output identifies the release the action installed. Supported runners are
x86-64 Linux and Windows, and Apple silicon macOS.

## Other CI systems

To check a model with Docker, mount the directory containing it at `/work`:

```sh
docker run --rm -v "$PWD:/work" ghcr.io/ritabratamaiti/haze-lang models/payments.hz
```

With the install script, on a Linux or macOS runner:

```sh
curl -sSfL https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.sh | sh
~/.local/bin/haze models/*.hz
```

For a reproducible installation, set `HAZE_VERSION` in the install script's environment.

## Reading results from a program

Read `haze --json` one line at a time. Each JSON object has `file`, `line`, `column`,
`severity`, and `message` fields. Structured results have a `kind` field that identifies the
other fields you can read. A claim's `belief` is a rational number written as a string, such
as `"999/1000"`; parse it as a fraction to compare it without rounding.

This Python example reads the `usually_succeeds` claim from [Your first model](Getting-Started.md):

```python
import json
import subprocess
from fractions import Fraction

out = subprocess.run(["haze", "--json", "client.hz"], capture_output=True, text=True).stdout
for line in out.splitlines():
    record = json.loads(line)
    if record.get("kind") == "claim" and record["name"] == "usually_succeeds":
        belief = Fraction(record["belief"])
        print(f"usually_succeeds: belief {belief} = {float(belief):.6f}")
        assert belief >= Fraction(999, 1000)
```

```
usually_succeeds: belief 999/1000 = 0.999000
```

The example inspects one result. If you also kept the tutorial's `always_succeeds` theorem,
the script prints the line above even though the checker rejected that theorem. In a CI job,
check the process exit status as well. See [Command line and JSON](Command-Line.md#json-output)
for the fields available on each result.
[Testing real code](../examples/Conformance/README.md) uses this output to check a Python
implementation against its model.

## Keeping checks fast

If a check gets slow, start with the counts for that property. Time depends on the number of
distinct configurations and parameter assignments, as well as the size of the fractions.

- Compare `states/step` on bounded properties and `reachable states` on unbounded ones. If the
  count keeps growing, look for a clock or counter the property reads. Haze already ignores
  variables it can show don't affect the answer.
- Lower `k` in `always[k]` or `eventually[k]` only if a shorter check answers your question.
  For an unbounded property, a smaller `explore` budget keeps the same question but can widen
  the interval.
- Count the combinations of fuzzy parameter values the property uses. Each combination adds a
  check. If you drop candidate values, the result no longer covers them.
