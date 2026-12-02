export function root(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="root"]')?.content ?? "./";
}

export function pageData<T>(): T {
  const el = document.getElementById("page-data");
  return el ? JSON.parse(el.textContent || "{}") : ({} as T);
}

export function common() {
  document.documentElement.classList.add("js");
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
    const label = btn.textContent;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById(btn.dataset.copy!)!.textContent!.trim());
        btn.textContent = "Copied";
      } catch {
        btn.textContent = "Select the text to copy";
      }
      setTimeout(() => { btn.textContent = label; }, 1800);
    });
  }
  for (const group of document.querySelectorAll("[data-tabs]")) {
    const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>("button[aria-controls]"));
    function choose(i: number) {
      buttons.forEach((b, j) => {
        b.classList.toggle("active", i === j);
        b.setAttribute("aria-pressed", String(i === j));
        document.getElementById(b.getAttribute("aria-controls")!)!.hidden = i !== j;
      });
    }
    buttons.forEach((b, i) => b.addEventListener("click", () => choose(i)));
    choose(0);
  }
  const menu = document.querySelector<HTMLButtonElement>(".nav-toggle");
  const open = (value: boolean) => {
    document.body.classList.toggle("nav-open", value);
    menu?.setAttribute("aria-expanded", String(value));
  };
  menu?.addEventListener("click", () => open(!document.body.classList.contains("nav-open")));
  addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) { open(false); menu?.focus(); }
  });
}
