import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const file = process.env.BEACON_FILE || "/data/positions.json";
const port = Number(process.env.PORT || 8788);

function load() {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return { positions: [] };
  }
}

function save(db) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(db, null, 2));
}

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (url.pathname === "/positions" && req.method === "GET") {
    const key = url.searchParams.get("publicKey");
    const db = load();
    const positions = db.positions.filter((item) => !key || item.publicKey === key);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ positions }));
    return;
  }
  if (url.pathname === "/positions" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      const entry = JSON.parse(body);
      const db = load();
      db.positions.push(entry);
      save(db);
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(port, () => {
  console.log(`Pont balise sur ${port}. Il ne contacte ni Apple ni Google.`);
});
