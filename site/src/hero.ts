import { engine } from "./engine";
import { fmtRat, parseRat } from "./rat";
import { linkTo } from "./share";
import { heroModel } from "./hero-model.mjs";

/** One simulated payment, distinct from the exact probability reported by Haze. */
function sample(loss: number, keyed: boolean): boolean {
  let charges = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (Math.random() < loss) continue;
    if (!keyed || charges === 0) charges++;
    if (Math.random() >= loss) break;
  }
  return charges > 1;
}

export function mountHero(root: string, published: Record<string, string>) {
  const slider = document.querySelector<HTMLInputElement>("#hero-loss")!;
  const key = document.querySelector<HTMLInputElement>("#hero-idem")!;
  const result = document.getElementById("hero-exact")!;
  const link = document.querySelector<HTMLAnchorElement>("#hero-play")!;
  const status = document.getElementById("hero-status")!;
  const samples = document.getElementById("hero-sim")!;
  const sampleButton = document.querySelector<HTMLButtonElement>("#sample-run")!;
  const controls = document.querySelector<HTMLFieldSetElement>("#hero-controls")!;
  let revision = 0;

  function display(q: string) {
    const r = parseRat(q);
    if (!r) throw new Error("Missing model probability");
    const pct = document.createElement("strong");
    pct.className = "exact";
    pct.textContent = `${fmtRat(`${100n * r.n}/${r.d}`)}%`;
    const fraction = document.createElement("span");
    fraction.textContent = r.n === 0n ? "No second charge in this model." : `P = ${fmtRat(q)} (${q})`;
    result.replaceChildren(pct, fraction);
  }

  async function update() {
    const id = ++revision;
    const loss = Number(slider.value) / 100;
    const source = heroModel(loss.toString(), key.checked);
    document.getElementById("hero-loss-value")!.textContent = `${slider.value}%`;
    slider.setAttribute("aria-valuetext", `${slider.value} percent`);
    document.getElementById("trace-charges")!.textContent = key.checked ? "1" : "2";
    document.getElementById("trace-note")!.textContent = key.checked
      ? "The retry has the same key. The server recognizes the earlier charge."
      : "The server treats the retry as another payment.";
    samples.textContent = "";
    display(published[`${slider.value}:${key.checked}`]);
    status.textContent = "Published result. Checking this setting locally…";
    const url = await linkTo(new URL(`${root}play/`, document.baseURI), source);
    if (id !== revision) return;
    link.href = url;
    try {
      const { records } = await engine(root).check(source);
      if (id !== revision) return;
      const prob = records.find(r => r.kind === "prob");
      if (!prob || prob.belief !== prob.plausibility) throw new Error("No exact result");
      display(prob.belief);
      status.textContent = "Checked in this browser. Each request and reply can be lost independently.";
    } catch {
      if (id === revision) status.textContent = "Showing the published check for these inputs.";
    }
  }
  sampleButton.addEventListener("click", () => {
    let twice = 0;
    for (let i = 0; i < 1000; i++) if (sample(Number(slider.value) / 100, key.checked)) twice++;
    samples.textContent = `Sample: ${twice} of 1,000 payments charged more than once.`;
  });
  slider.addEventListener("input", update);
  key.addEventListener("change", update);
  controls.disabled = false;
  sampleButton.hidden = false;
  void update();
}
