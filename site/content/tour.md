## Exact probabilities

Use `#prob` to measure an event and `#eval` to inspect the distribution of a value.
Two fair six-sided dice have 36 equally likely outcomes. Six add up to seven; six are doubles.
The first two queries both return `1/6`, without sampling any rolls.

`input` names a random value. `uniform(1, 6)` includes both endpoints. Change one die to
`uniform(1, 8)` and use the `#eval` output to see what happened to the possible totals.

```haze
input die1 : Num ~ uniform(1, 6)
input die2 : Num ~ uniform(1, 6)
#prob die1 + die2 == 7
#prob die1 == die2
#eval die1 + die2
```

## Definitions and distributions

Use a definition when one part of a model depends on an earlier choice.
Here a request goes east half the time, west 30% of the time and to Asia for the remaining 20%.
`match` looks up the failure rate for the chosen region. The total failure probability is
`0.5 × 0.01 + 0.3 × 0.02 + 0.2 × 0.05`, or `21/1000`.

```haze
enum Region = East | West | Asia

input region : Region ~ {East: 0.5, West: 0.3, Asia: 0.2}
def fail_rate : Num := match region { East => 0.01, West => 0.02, Asia => 0.05 }
input failed : Bool ~ flip(fail_rate)

#prob failed
#eval region
```

## Systems that change over time

A `system` keeps state from one step to the next. This worker stops as soon as the service answers. It gets at most three attempts, each with a
fresh 20% chance of failure. All three fail with probability `1/125`.

The `step` block advances the worker once. `eventually[3]` asks whether it finished by the
third step; `after[3]` reads its call count at that step, even if it finished earlier.

```haze
system Worker {
  var calls : Num := 0
  var done : Bool := false
  step {
    if not done and calls < 3 {
      calls := calls + 1
      if flip(0.8) { done := true }
    }
  }
}

#prob Worker |= eventually[3] done
#eval Worker |= after[3] calls
```

## Theorems and counterexamples

A theorem states a requirement that must hold with certainty. Here it says the charge count never exceeds one in six steps. Let a request arrive and
its reply get lost. If the retry arrives too, look at `charges` in the counterexample.
Replace the increment with `if charges == 0 { charges := 1 }` to model a server that
recognizes the second request as the same payment.

```haze
system Client {
  var attempts : Num := 0
  var charges : Num := 0
  var done : Bool := false
  step {
    if not done and attempts < 3 {
      attempts := attempts + 1
      if flip(0.9) {                      -- the request arrives
        charges := charges + 1
        if flip(0.9) { done := true }      -- and so does the reply
      }
    }
  }
}

theorem never_charged_twice : Client |= always[6] charges <= 1
```

## Claims with bounds

A claim sets an acceptable probability for a requirement. At 95% success per attempt, three attempts deliver with probability `0.999875`. The client
needs the third attempt only if the first two fail, with probability `0.0025`. The first
claim sets a minimum for delivery; the second sets a maximum for needing that last call.

```haze
system Retry {
  var tries : Num := 0
  var ok : Bool := false
  step {
    if not ok and tries < 3 {
      tries := tries + 1
      ok := flip(0.95)
    }
  }
}

claim usually_works : Retry |= eventually[3] ok with prob >= 0.999
claim rarely_three_tries : Retry |= eventually[3] tries == 3 with prob <= 0.01
```

## Rough numbers

A fuzzy parameter represents an estimate that stays fixed throughout a run. In `param fail`,
the number after each colon rates the support for that candidate. Possibilities are specified
independently: several candidates can have full support.

Both attempts use the same rate. At 2% loss they both fail with probability `0.0004`;
at 5% it's `0.0025`. Read the parameter table before deciding whether the `0.999` delivery
requirement holds.

```haze
param fail : Num ~= {0.01: 0.5, 0.02: 1, 0.05: 0.4}

input first : Bool ~ flip(fail)
input second : Bool ~ flip(fail)

claim one_retry_is_enough : not (first and second) with prob >= 0.999
#prob first and second
```

## Evidence and Bayes' rule

Conditioning revises the distribution of possible causes when new evidence arrives.
Before the alert, the model puts the chance of a bad deployment at 20%. The alert is much
more common for a database fault. Seeing it reduces the chance of a bad deployment to `4/67`.
`given alert` conditions just one query; `observe alert` conditions the queries that follow it.

```haze
enum Cause = Database | Network | Deploy
input cause : Cause ~ {Database: 0.5, Network: 0.3, Deploy: 0.2}
input alert : Bool ~ match cause { Database => flip(0.9), Network => flip(0.6), Deploy => flip(0.2) }

#prob cause == Deploy given alert
observe alert
#eval cause
```

## Runs of any length

An unbounded query includes runs that continue past any chosen step limit. In this game,
start halfway between zero and six dollars. Fair bets make either stopping point equally
likely. The expected number of steps is nine, although no fixed number of steps guarantees
that the game is over. Leave the horizon off `eventually` to include those longer games.

```haze
system Game {
  var money : Num := 3
  step {
    if money > 0 and money < 6 {
      if flip(0.5) { money := money + 1 } else { money := money - 1 }
    }
  }
}

claim win : Game |= eventually money == 6
#expect Game |= steps until money == 0 or money == 6
theorem never_negative : Game |= always money >= 0
```

## Tests ranked by probability

A probability-ranked suite lets you choose which histories to replay against an implementation.
For this job, the three most likely runs finish on attempt one, two or three. The missing case is
three failures in a row. `#tests` reports both the suite's coverage and a failing run.
Use its named decisions to drive a fake service in an implementation test.

[Read the worker tutorial](../docs/first-model/) for a longer model, or
[look up a query](../docs/reference/) in the language reference.

```haze
system Job {
  var tries : Num := 0
  var done : Bool := false
  step {
    if not done and tries < 3 {
      tries := tries + 1
      let failed := flip(0.2)
      if not failed { done := true }
    }
  }
}

#tests[3] Job |= after[3] done
```
