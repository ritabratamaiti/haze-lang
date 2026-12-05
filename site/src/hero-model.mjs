export const chargeQuery = idempotent => `#prob Client(${idempotent}) |= eventually charges >= 2`;

// The model behind the home page's animation. The site build precomputes its results with it, and
// the page checks it live as the controls change.
export const heroModel = (loss, idempotent) => `enum Phase = Sending | Waiting | Done | GaveUp
def loss : Num := ${loss}

system Client(idempotent : Bool) {
  var phase : Phase := Sending
  var attempts : Num := 0
  var charges : Num := 0
  step {
    match phase {
      Sending => {
        attempts := attempts + 1
        if flip(loss) { phase := Waiting }
        else {
          if not idempotent or charges == 0 { charges := charges + 1 }
          if flip(loss) { phase := Waiting } else { phase := Done }
        }
      }
      Waiting => { if attempts < 3 { phase := Sending } else { phase := GaveUp } }
      _ => skip
    }
  }
}

${chargeQuery(idempotent)}
`;

/** @typedef {"send"|"bank"|"paid"|"retry"|"wait"|"stop"|"request"|"lostRequest"|"reply"|"lostReply"} PaymentStop */

/** One history sampled from the same retry rules, not the source of the exact result. */
export function samplePayment(loss, keyed, draw = Math.random) {
  /** @type {PaymentStop[]} */
  const steps = ["send"];
  let charges = 0, secondChargeAt = -1;
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (draw() < loss) {
      steps.push("request", "lostRequest", "wait");
    } else {
      steps.push("bank");
      if (!keyed || charges === 0) {
        charges++;
        if (charges === 2) secondChargeAt = steps.length - 1;
      }
      if (draw() >= loss) {
        steps.push("paid");
        return { steps, secondChargeAt };
      }
      steps.push("reply", "lostReply", "wait");
    }
    if (attempt < 3) steps.push("retry", "send");
  }
  steps.push("stop");
  return { steps, secondChargeAt };
}
