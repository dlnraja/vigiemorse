import assert from "node:assert/strict";
import test from "node:test";
import { changelogFromCommits, nextVersion, renderFdroid } from "./version.mjs";

test("incrémente selon le palier", () => {
  assert.equal(nextVersion("1.1.0", "patch"), "1.1.1");
  assert.equal(nextVersion("1.1.0", "minor"), "1.2.0");
  assert.equal(nextVersion("1.1.0", "major"), "2.0.0");
  assert.equal(nextVersion("1.1.0", "explicit", "1.4.2"), "1.4.2");
});

test("refuse une version explicite illisible", () => {
  assert.throws(() => nextVersion("1.1.0", "explicit", "deux"));
});

test("rédige le journal sans les commits de merge", () => {
  const text = changelogFromCommits(["feat: relais", "Merge pull request #3", "fix: apk"]);
  assert.match(text, /feat: relais/);
  assert.match(text, /fix: apk/);
  assert.doesNotMatch(text, /Merge pull/);
});

test("la recette F-Droid met le prebuild sur une seule ligne", () => {
  const yaml = renderFdroid(
    [{ versionName: "1.1.0", versionCode: 2, commit: "v1.1.0" }],
    { versionName: "1.1.0", versionCode: 2 },
  );
  assert.match(yaml, /Categories:\n {2}- Navigation\n {2}- Security/);
  assert.match(yaml, /prebuild: cd \.\.\/\.\./);
  assert.doesNotMatch(yaml, /prebuild:\n/);
  assert.match(yaml, /CurrentVersion: 1\.1\.0/);
});
