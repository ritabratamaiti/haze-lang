# Fuzzy parameters

You can know that packets sometimes get lost without knowing the loss rate. If the rate is
fixed for the duration of a run, a fuzzy parameter lets you list the rates that fit your
evidence. Haze then reports how the delivery probability changes across those rates. See the
[language reference](Language-Reference.md#fuzzy-parameters) for declaration syntax and
[Design and semantics](Design.md#fuzzy-parameters) for the formal definitions.

## Random inputs and fuzzy parameters

Use an `input` when a run draws a value at random. Here 50% of runs use `East`:

```haze
input region : Region ~ {East: 0.5, West: 0.3, Asia: 0.2}
```

Use a `param` when the quantity has one fixed value but you're unsure which value it is.
Give each candidate a possibility from 0 to 1:

```haze
param loss : Num ~= {0.01: 0.6, 0.02: 1, 0.05: 0.5, 0.1: 0.2}
```

At `loss = 0.05`, each call to `flip(loss)` has a 5% chance of a lost packet. The `0.5` in
that parameter entry rates the support for the estimate, perhaps from a dashboard or vendor
figure. It doesn't mean that half the packets use the 5% rate.

## Choosing possibilities

Assign possibilities according to how well each estimate fits the evidence. They don't need
to add up to 1:

- 1 means the value is fully consistent with what you know. At least one value must have
  possibility 1.
- Values between 0 and 1 are less consistent with what you know, but can't be ruled out.
- Leave out values the evidence rules out. A value with possibility 0 also contributes nothing.

Suppose the loss rate has been as low as 1%, is usually near 2%, and could reach 5%. A rate
of 10% would surprise you, but you can't rule it out. One way to record that assessment is:

```haze
param loss : Num ~= {0.01: 0.6, 0.02: 1, 0.05: 0.5, 0.1: 0.2}
```

These numbers express a judgment, not a conversion from observed frequencies. Both the
candidate values and their possibilities can change the verdict. Use the per-value results
to see what the model predicts at a particular rate before interpreting the combined bounds.

## What the answer means

In [Your first model](Getting-Started.md), the client has three attempts and
`fail ≈ {0.05: 0.5, 0.1: 1, 0.2: 0.3}`. Its report gives lower and upper delivery bounds
(*belief* and *plausibility*) followed by the probability at each fixed rate:

```
  belief 0.9969 · plausibility 0.999438 (=15991/16000) · graded
  by fuzzy parameter (π = possibility):
    fail = 0.05  π 0.5     0.999875
    fail = 0.1   π 1       0.999
    fail = 0.2   π 0.3     0.992
```

To reconstruct the belief, set a cutoff for possibility and take the lowest delivery
probability among the rates that meet it. As you lower the cutoff, the set changes twice:

- For a cutoff above 0.5 and up to 1, only `fail = 0.1` qualifies. Its result is 0.999.
- Above 0.3 and up to 0.5, `fail = 0.05` also qualifies. The lowest result is still 0.999.
- Above 0 and up to 0.3, all three qualify. The lowest result is now 0.992.

Weight each minimum by the width of its band: 0.5 × 0.999 + 0.2 × 0.999 + 0.3 × 0.992 =
0.9969. That's the belief. Using the maximum in each band gives the plausibility,
15991/16000 (about 0.999438). Notice that the belief is higher than 0.992: it isn't the
worst case across all rates. The 20% rate affects only the band of width 0.3.

The two numbers are the belief and plausibility of Dempster–Shafer theory. When a property doesn't
involve chance, they're the necessity and possibility of possibility theory. In
[`tests/basics.hz`](../tests/basics.hz), `load ≈ {50: 0.5, 70: 1, 90: 0.4}` gives `load > 80` a
plausibility of 0.4, because its only supporting value has possibility 0.4, and `load <= 80` a
belief of 0.6.

## Bounds and theorems

The direction of the requirement determines which end of the interval to use:

- `with prob >= q` passes if the belief is at least `q`. Use it for a minimum delivery rate.
- `with prob <= q` passes if the plausibility is at most `q`. Use it for a maximum failure rate.
- A `theorem` passes only if the belief is 1: the property must hold with certainty at every
  parameter assignment with positive possibility.

If Haze reports a counterexample to a bound, the example comes from an assignment whose
result misses that bound. The verdict itself uses the combined interval.

## Several parameters

Haze checks the combinations of values for the parameters the query depends on. A combination's
possibility is the smallest possibility among its values. Four relevant parameters with four
possible values each make 256 separate checks. Haze can run those checks in parallel.

For more than six combinations with differing results, the output summarizes them and ranks
the parameters by how much the result changes when one varies and the rest stay fixed at
their best-supported values (see [Reading results](Reading-Results.md#results-by-parameter-value)).
Use that comparison to choose an estimate to investigate. It doesn't measure interactions
between parameters.

## Parameters and evidence

`observe` conditions each assignment's worlds on the evidence. Haze drops assignments where
the evidence is impossible; it doesn't multiply the surviving possibilities by the likelihood
of the evidence. If no assignment of possibility 1 survives, Haze normalizes the combined
bounds by the highest remaining possibility. [Design and semantics](Design.md#fuzzy-parameters)
gives the formula.

## Tests

`#tests` uses an assignment with the highest possibility to generate runs for replay. To
size the statistical test, it uses the assignment with the highest modeled failure rate.
Read the parameter values on both parts of the output; they can differ.

## Fuzzy sets are something else

Haze also has fuzzy sets, for requirements without a sharp cutoff, such as "the request is fast".
A fuzzy set is a function that returns a degree of truth (`Deg`), and `is` tests membership:

```haze
def fast(ms : Num) : Deg := ramp_down(ms, 200, 1000)
```

Here `fast` grades a measured latency even if you know it exactly. A fuzzy parameter, in
contrast, would express uncertainty about the latency itself. A model can use both. The
`logic` setting selects the rules for fuzzy connectives such as `and` and `or`; `not` takes
the complement of a degree. None of these operations changes how Haze combines parameters.
