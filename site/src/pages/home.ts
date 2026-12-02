import { common, root, pageData } from "../common";
import { mountHero } from "../hero";
import { mountWidget, Preset } from "../widget";

common();
const data = pageData<{ hero: Record<string, string>; presets: Preset[] }>();
mountHero(root(), data.hero);
mountWidget(document.getElementById("try")!, { presets: data.presets, root: root(), compact: true });
