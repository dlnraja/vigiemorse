export function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!match) throw new Error(`Version illisible : ${value}`);
  return match.slice(1, 4).map(Number);
}

export function formatVersion([major, minor, patch]) {
  return `${major}.${minor}.${patch}`;
}

export function nextVersion(current, bump, explicit = "") {
  if (bump === "explicit") {
    parseVersion(explicit);
    return explicit;
  }
  const [major, minor, patch] = parseVersion(current);
  if (bump === "major") return formatVersion([major + 1, 0, 0]);
  if (bump === "minor") return formatVersion([major, minor + 1, 0]);
  if (bump === "patch") return formatVersion([major, minor, patch + 1]);
  throw new Error(`Palier inconnu : ${bump}`);
}

export function changelogFromCommits(messages) {
  const lines = messages
    .map((message) => message.split("\n")[0].trim())
    .filter((line) => line && !line.startsWith("Merge ") && !line.startsWith("Publie v"));
  if (!lines.length) return "Publication de maintenance.";
  return lines.map((line) => `- ${line}`).join("\n");
}

export function renderFdroid(builds, current) {
  const blocks = builds
    .map((build) => `  - versionName: ${build.versionName}
    versionCode: ${build.versionCode}
    commit: ${build.commit}
    subdir: android/app
    sudo:
      - apt-get update
      - apt-get install -y curl ca-certificates tar xz-utils
    gradle:
      - yes
    prebuild: cd ../.. && curl -fsSL https://nodejs.org/dist/v22.21.0/node-v22.21.0-linux-x64.tar.xz | tar -xJ && export PATH="$PWD/node-v22.21.0-linux-x64/bin:$PATH" && npm ci && npm run build && npx cap sync android
    scandelete:
      - node_modules
      - node-v22.21.0-linux-x64
    ndk: r27`)
    .join("\n\n");
  return `Categories:
  - Navigation
  - Security
License: MIT
AuthorName: dlnraja
WebSite: https://dlnraja.github.io/vigiemorse/
SourceCode: https://github.com/dlnraja/vigiemorse
IssueTracker: https://github.com/dlnraja/vigiemorse/issues
Changelog: https://github.com/dlnraja/vigiemorse/releases

Name: VigieMorse
AutoName: VigieMorse
Summary: Alerte discrète par rythme, entraide et preuves horodatées

RepoType: git
Repo: https://github.com/dlnraja/vigiemorse.git

Builds:
${blocks}

AutoUpdateMode: Version
UpdateCheckMode: Tags
CurrentVersion: ${current.versionName}
CurrentVersionCode: ${current.versionCode}
`;
}
