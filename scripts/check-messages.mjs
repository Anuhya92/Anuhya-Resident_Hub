// Checks that every translation key used in src/ exists in both language files,
// and that English and Swedish have exactly the same keys.
// Usage: npm run check:messages
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
  });
}
const flat = (o, prefix = "") =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

const used = new Map();
for (const file of walk("src")) {
  const src = readFileSync(file, "utf8");
  const vars = {};
  for (const m of src.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:getTranslations|useTranslations)\(\s*"([\w.]+)"\s*\)/g)) vars[m[1]] = m[2];
  for (const [name, ns] of Object.entries(vars)) {
    for (const m of src.matchAll(new RegExp(`(?<![\\w.])${name}\\(\\s*(?:\`([^\`]+)\`|"([^"]+)")`, "g"))) {
      used.set(`${ns}.${m[1] ?? m[2]}`, file);
    }
  }
}
const en = new Set(flat(JSON.parse(readFileSync("src/messages/en.json", "utf8"))));
const sv = new Set(flat(JSON.parse(readFileSync("src/messages/sv.json", "utf8"))));
let problems = 0;
for (const [key, file] of used) {
  for (const [loc, have] of [["en", en], ["sv", sv]]) {
    const ok = key.includes("${") ? [...have].some((h) => h.startsWith(key.split("${")[0])) : have.has(key);
    if (!ok) { console.log(`${loc} missing: ${key} (${file})`); problems++; }
  }
}
for (const k of en) if (!sv.has(k)) { console.log(`only in English: ${k}`); problems++; }
for (const k of sv) if (!en.has(k)) { console.log(`only in Swedish: ${k}`); problems++; }
console.log(`${used.size} keys checked, ${problems} problems`);
process.exit(problems ? 1 : 0);
