import { readFileSync } from "node:fs";

const file = process.argv[2] || "fdroid/fr.vigiemorse.app.yml";
const text = readFileSync(file, "utf8");
const errors = [];
if (text.includes("\r\n")) errors.push("fins de ligne CRLF");
if (text.includes("google-services")) errors.push("plugin google-services présent");
const nav = text.indexOf("- Navigation");
const security = text.indexOf("- Security");
if (nav < 0 || security < 0 || nav > security) errors.push("Categories doit lister Navigation puis Security");
if (/prebuild:\n/.test(text)) errors.push("prebuild d'une seule commande doit être une chaîne, pas une liste");
const codes = [...text.matchAll(/versionCode: (\d+)/g)].map((match) => Number(match[1]));
for (let i = 1; i < codes.length; i++) {
  if (codes[i] <= codes[i - 1]) errors.push(`versionCode non croissant : ${codes[i - 1]} puis ${codes[i]}`);
}
if (!text.includes("CurrentVersionCode:")) errors.push("CurrentVersionCode manquant");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`recette ${file} acceptable (${codes.length} builds)`);
