import { common, pageData } from "../common";
import { renderRecords } from "../render";
import type { Record_ } from "../engine";

common();
const records = new Map(pageData<{examples: {id: string; records: Record_[]}[]}>().examples.map(e => [e.id, e.records]));
const select = document.querySelector<HTMLSelectElement>("#gallery-field")!;
const groups = Array.from(document.querySelectorAll<HTMLElement>("[data-group]"));
function filter() {
  const requested = location.hash.slice(1);
  select.value = groups.some(g => g.id === requested) ? requested : "";
  for (const group of groups) group.hidden = !!select.value && group.id !== select.value;
}
select.addEventListener("change", () => {
  const url = new URL(location.href);
  url.hash = select.value;
  history.pushState(null, "", url);
  filter();
});
addEventListener("hashchange", filter);
filter();
for (const el of document.querySelectorAll<HTMLDetailsElement>(".example")) {
  const show = () => {
    if (!el.open) return;
    renderRecords(el.querySelector<HTMLElement>(".results")!, records.get(el.dataset.id!)!);
    el.removeEventListener("toggle", show);
  };
  el.addEventListener("toggle", show);
  show();
}
