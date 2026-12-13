import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { changelogFromCommits, nextVersion, renderFdroid } from "./version.mjs";

const bump = process.argv[2] || "patch";
const explicit = process.argv[3] || "";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const gradle = readFileSync("android/app/build.gradle", "utf8");
const codeMatch = gradle.match(/versionCode (\d+)/);
const currentCode = codeMatch ? Number(codeMatch[1]) : 1;
const version = nextVersion(pkg.version, bump, explicit);
const versionCode = currentCode + 1;

pkg.version = version;
writeFileSync("package.json", `${JSON.stringify(pkg, null, 2)}\n`);

const lockPath = "package-lock.json";
const lock = JSON.parse(readFileSync(lockPath, "utf8"));
lock.version = version;
if (lock.packages?.[""]) lock.packages[""].version = version;
writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

writeFileSync(
  "android/app/build.gradle",
  gradle.replace(/versionCode \d+/, `versionCode ${versionCode}`).replace(/versionName "[^"]+"/, `versionName "${version}"`),
);

const fdroid = readFileSync("fdroid/fr.vigiemorse.app.yml", "utf8");
const builds = [...fdroid.matchAll(/versionName: ([\d.]+)\n\s+versionCode: (\d+)\n\s+commit: (\S+)/g)].map((match) => ({
  versionName: match[1],
  versionCode: Number(match[2]),
  commit: match[3],
}));
if (!builds.some((build) => build.versionName === version)) {
  builds.push({ versionName: version, versionCode, commit: `v${version}` });
}
writeFileSync("fdroid/fr.vigiemorse.app.yml", renderFdroid(builds, { versionName: version, versionCode }));

let messages = [];
try {
  messages = execSync("git log --pretty=%s $(git describe --tags --abbrev=0)..HEAD", { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
} catch {
  messages = [`Publication ${version}`];
}
const notes = changelogFromCommits(messages);
for (const locale of ["fr-FR", "en-US"]) {
  const dir = `fastlane/metadata/android/${locale}/changelogs`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${versionCode}.txt`, `${notes}\n`);
}

if (process.env.GITHUB_OUTPUT) {
  writeFileSync(process.env.GITHUB_OUTPUT, `tag=v${version}\nversion=${version}\ncode=${versionCode}\n`, { flag: "a" });
}
console.log(`v${version} (${versionCode})`);
