import assert from "node:assert/strict";
import test from "node:test";
import { huaweiConfigured, publishHuawei } from "./huawei.mjs";

test("ignore Huawei sans secrets", async () => {
  const result = await publishHuawei({ env: {}, apk: new Uint8Array(), notes: "note", fetchImpl: async () => { throw new Error("réseau"); } });
  assert.equal(result.skipped, true);
  assert.equal(huaweiConfigured({}), false);
});

test("échoue si l'API Huawei refuse le jeton", async () => {
  await assert.rejects(() => publishHuawei({
    env: { HUAWEI_CLIENT_ID: "id", HUAWEI_CLIENT_SECRET: "secret", HUAWEI_APP_ID: "app" },
    apk: new Uint8Array([1]),
    notes: "note",
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }),
  }), /Jeton Huawei/);
});
