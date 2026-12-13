import { pathToFileURL } from "node:url";

const TOKEN_URL = "https://connect-api.cloud.huawei.com/api/oauth2/v1/token";

export function huaweiConfigured(env) {
  return Boolean(env.HUAWEI_CLIENT_ID && env.HUAWEI_CLIENT_SECRET && env.HUAWEI_APP_ID);
}

export async function publishHuawei({ env, apk, notes, fetchImpl = fetch }) {
  if (!huaweiConfigured(env)) return { skipped: true, reason: "secrets Huawei absents" };
  const tokenResponse = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.HUAWEI_CLIENT_ID,
      client_secret: env.HUAWEI_CLIENT_SECRET,
    }),
  });
  if (!tokenResponse.ok) throw new Error(`Jeton Huawei refusé (${tokenResponse.status})`);
  const token = await tokenResponse.json();
  const headers = { Authorization: `Bearer ${token.access_token}`, client_id: env.HUAWEI_CLIENT_ID };
  const uploadUrl = await fetchImpl(
    `https://connect-api.cloud.huawei.com/api/publish/v2/upload-url?appId=${encodeURIComponent(env.HUAWEI_APP_ID)}`,
    { headers },
  );
  if (!uploadUrl.ok) throw new Error(`URL d'envoi Huawei refusée (${uploadUrl.status})`);
  const upload = await uploadUrl.json();
  const body = new FormData();
  body.append("file", new Blob([apk]), "VigieMorse.apk");
  body.append("authCode", upload.authCode);
  const sent = await fetchImpl(upload.uploadUrl, { method: "POST", body });
  if (!sent.ok) throw new Error(`Envoi Huawei refusé (${sent.status})`);
  const file = await sent.json();
  const info = await fetchImpl(`https://connect-api.cloud.huawei.com/api/publish/v2/app-file-info?appId=${encodeURIComponent(env.HUAWEI_APP_ID)}`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ fileType: 5, files: [{ fileName: "VigieMorse.apk", fileDestUrl: file.fileDestUrl }] }),
  });
  if (!info.ok) throw new Error(`Fiche fichier Huawei refusée (${info.status})`);
  const language = await fetchImpl(`https://connect-api.cloud.huawei.com/api/publish/v2/app-language-info?appId=${encodeURIComponent(env.HUAWEI_APP_ID)}`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ lang: "fr-FR", newFeatures: notes }),
  });
  if (!language.ok) throw new Error(`Notes Huawei refusées (${language.status})`);
  const submit = await fetchImpl(`https://connect-api.cloud.huawei.com/api/publish/v2/app-submit?appId=${encodeURIComponent(env.HUAWEI_APP_ID)}`, {
    method: "POST",
    headers,
  });
  if (!submit.ok) throw new Error(`Soumission Huawei refusée (${submit.status})`);
  return { skipped: false };
}

const launchedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (launchedDirectly) {
  const env = process.env;
  if (!huaweiConfigured(env)) {
    console.log("Huawei ignoré : HUAWEI_CLIENT_ID, HUAWEI_CLIENT_SECRET ou HUAWEI_APP_ID absent.");
    process.exit(0);
  }
  const { readFile } = await import("node:fs/promises");
  const apk = await readFile(process.argv[2]);
  const notes = process.argv[3] || "Mise à jour VigieMorse";
  const result = await publishHuawei({ env, apk, notes });
  console.log(JSON.stringify(result));
}
