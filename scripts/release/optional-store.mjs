const stores = {
  amazon: ["AMAZON_CLIENT_ID", "AMAZON_CLIENT_SECRET", "AMAZON_APP_ID"],
  samsung: ["SAMSUNG_SERVICE_ACCOUNT", "SAMSUNG_APP_ID"],
};

const name = process.argv[2];
const required = stores[name];
if (!required) {
  console.error(`Boutique inconnue : ${name}`);
  process.exit(2);
}
const enabled = process.env[`ENABLE_${name.toUpperCase()}`] === "true";
if (!enabled) {
  console.log(`${name} ignoré : ENABLE_${name.toUpperCase()} n'est pas true.`);
  process.exit(0);
}
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`${name} activé mais secrets manquants : ${missing.join(", ")}`);
  process.exit(1);
}
console.error(`${name} : l'envoi n'est pas implémenté dans ce dépôt. Le job ne prétend pas avoir publié.`);
process.exit(1);
