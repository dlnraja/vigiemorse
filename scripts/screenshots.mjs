import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.VIGIE_URL ?? "http://127.0.0.1:5173";
const out = "docs/screenshots";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: "fr-FR",
  geolocation: { latitude: 48.8566, longitude: 2.3522 },
  permissions: ["geolocation"],
});
const page = await context.newPage();
page.on("pageerror", (error) => console.error("pageerror", error.message));

async function shot(name) {
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
}

await page.goto(`${base}/activer`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Tout activer" }).waitFor();
await shot("16-activer");

await page.goto(base, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /Un rythme/ }).waitFor();
await shot("01-accueil");

await page.goto(`${base}/rythme`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Votre rythme" }).waitFor();
await shot("02-rythme");

await page.goto(`${base}/armer`, { waitUntil: "domcontentloaded" });
const armButton = page.getByRole("button", { name: "Activer le déclenchement" });
if (await armButton.count()) await armButton.click();
await page.getByRole("button", { name: /Zone discrète/ }).waitFor();
await page.waitForTimeout(400);
await shot("03-armement");

await page.getByRole("button", { name: /Rejouer mon rythme/ }).click();
await page.getByRole("heading", { name: /Alerte dans/ }).waitFor();
await shot("04-confirmation");
await page.getByRole("button", { name: "Envoyer maintenant" }).click();
await page.getByText(/Alerte VGM-/).waitFor({ timeout: 8000 }).catch(() => undefined);
await page.goto(base, { waitUntil: "domcontentloaded" });
const codeText = await page.getByText(/Alerte VGM-/).innerText();
const code = codeText.match(/VGM-[A-Z2-9]{4}/)?.[0];
if (!code) throw new Error(`code introuvable: ${codeText}`);
console.log("code", code);

await page.goto(`${base}/alerte`);
await page.getByRole("button", { name: /extrait de test/ }).click();
await page.getByText(/Extrait de test/).waitFor();
await fetch(`http://127.0.0.1:8787/api/alerts/${code}/location`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ lat: 48.8592, lng: 2.3478, accuracy: 14, timestamp: new Date().toISOString() }),
});

await page.goto(`${base}/watch/${code}`, { waitUntil: "domcontentloaded" });
await page.getByTestId("rescue-card").waitFor();
await page.waitForTimeout(2500);
await shot("05-surveillance");

await page.goto(`${base}/alerte`);
await page.getByRole("button", { name: /Escalader/ }).click();
await page.waitForTimeout(600);
await page.goto(`${base}/communaute`, { waitUntil: "domcontentloaded" });
await page.getByText(/rayon informatif/).waitFor();
await page.waitForTimeout(2000);
await shot("06-communaute");

await page.goto(`${base}/preuves`);
await page.getByText(/Chaîne SHA-256/).waitFor();
await shot("07-preuves");

await page.goto(`${base}/outils`);
await page.getByRole("heading", { name: "Outils d'urgence" }).waitFor();
await shot("08-outils");

await page.goto(`${base}/trajet`);
await page.getByRole("heading", { name: "Trajet sécurisé" }).waitFor();
await shot("09-trajet");

await page.goto(`${base}/camouflage`);
await page.getByText("Calcul").waitFor();
await shot("10-camouflage");

await page.goto(`${base}/profils`);
await page.getByRole("heading", { name: "Profils d'usage" }).waitFor();
await shot("11-profils");

await page.goto(`${base}/etalonner`);
await page.getByRole("heading", { name: "Étalonnage" }).waitFor();
await shot("12-etalonnage");

await page.goto(`${base}/accompagnement`);
await page.getByRole("heading", { name: "Accompagnement" }).waitFor();
await page.waitForTimeout(600);
await shot("13-accompagnement");

await page.goto(`${base}/relais`);
await page.getByRole("heading", { name: "Relais hors réseau" }).waitFor();
await shot("14-relais");

await page.goto(`${base}/incident`);
await page.getByRole("heading", { name: /Incident|Carte d'incident/ }).waitFor();
await shot("15-incident");

await browser.close();
console.log("ok", code);
