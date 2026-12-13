import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type NextFunction, type Request, type Response } from "express";
import { WebSocket, WebSocketServer, type WebSocket as Socket } from "ws";
import type { ChatMessage, PublicAlert } from "../../src/shared/alertModel";
import { Store } from "./store";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dataDir = path.join(root, "data");
const store = new Store(path.join(dataDir, "store.json"), path.join(dataDir, "audio"));
const app = express();
const server = http.createServer(app);
const sockets = new Set<Socket>();

app.use(express.json({ limit: "12mb" }));

function send(socket: Socket, payload: unknown) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function broadcast(alert: PublicAlert) {
  for (const socket of sockets) send(socket, { type: "alert", alert });
}

function broadcastAudio(code: string, timestamp: string, base64: string) {
  for (const socket of sockets) send(socket, { type: "audio", code, timestamp, base64 });
}

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (socket) => {
  sockets.add(socket);
  socket.on("close", () => sockets.delete(socket));
  socket.on("message", (raw) => {
    try {
      const message = JSON.parse(String(raw)) as { type?: string; code?: string };
      if (message.type === "subscribe" && message.code) {
        const alert = store.getAlert(message.code);
        if (alert) send(socket, { type: "alert", alert });
      }
    } catch {
      send(socket, { type: "error", error: "Message illisible." });
    }
  });
});

setInterval(() => {
  for (const alert of store.tick()) broadcast(alert);
}, 1000);

function num(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
}

function coords(body: Record<string, unknown>) {
  const lat = num(body.lat);
  const lng = num(body.lng);
  if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng, accuracy: num(body.accuracy) ?? 30 };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "vigiemorse" });
});

app.post("/api/bootstrap", (req, res) => {
  const deviceId = String(req.body?.deviceId ?? "");
  if (!deviceId) return res.status(400).json({ error: "Appareil manquant." });
  const { device, active } = store.bootstrap(deviceId);
  res.json({
    device: {
      id: device.id,
      displayName: device.displayName,
      phone: device.phone,
      note: device.note,
      escalationDelayMs: device.escalationDelayMs,
      persist48h: device.persist48h,
      contacts: device.contacts,
    },
    active,
    helpers: store.helpers(),
    places: store.places(),
  });
});

app.put("/api/profile", (req, res) => {
  const deviceId = String(req.body?.deviceId ?? "");
  if (!deviceId) return res.status(400).json({ error: "Appareil manquant." });
  const device = store.updateProfile(deviceId, req.body ?? {});
  res.json({
    device: {
      id: device.id,
      displayName: device.displayName,
      phone: device.phone,
      note: device.note,
      escalationDelayMs: device.escalationDelayMs,
      persist48h: device.persist48h,
      contacts: device.contacts,
    },
  });
});

app.post("/api/alerts", (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const position = coords(body);
    const trigger = body.trigger;
    const role = body.role;
    if (trigger !== "morse" && trigger !== "timer" && trigger !== "community" && trigger !== "manual" && trigger !== "accompagnement") {
      return res.status(400).json({ error: "Déclencheur inconnu." });
    }
    if (role !== "victim" && role !== "witness") return res.status(400).json({ error: "Rôle inconnu." });
    const alert = store.createAlert({
      deviceId: String(body.deviceId ?? ""),
      code: String(body.code ?? ""),
      trigger,
      role,
      origin: String(body.origin ?? ""),
      lat: position?.lat,
      lng: position?.lng,
      accuracy: position?.accuracy,
      duress: Boolean(body.duress),
    });
    broadcast(alert);
    res.status(201).json({ alert });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Création impossible." });
  }
});

app.get("/api/alerts/:code", (req, res) => {
  const alert = store.getAlert(String(req.params.code));
  if (!alert) return res.status(404).json({ error: "Alerte introuvable ou expirée." });
  res.json({ alert });
});

app.post("/api/alerts/:code/location", (req, res) => {
  try {
    const position = coords((req.body ?? {}) as Record<string, unknown>);
    if (!position) return res.status(400).json({ error: "Coordonnées invalides." });
    const timestamp = typeof req.body?.timestamp === "string" ? req.body.timestamp : new Date().toISOString();
    const result = store.addPosition(String(req.params.code), { ...position, timestamp });
    if (result.accepted) broadcast(result.alert);
    res.json(result);
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Position refusée." });
  }
});

app.post("/api/alerts/:code/note", (req, res) => {
  try {
    const alert = store.addNote(String(req.params.code), String(req.body?.text ?? ""));
    broadcast(alert);
    res.json({ alert });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Note refusée." });
  }
});

app.post("/api/alerts/:code/audio", (req, res) => {
  try {
    const base64 = String(req.body?.base64 ?? "");
    const bytes = new Uint8Array(Buffer.from(base64, "base64"));
    if (bytes.byteLength < 44) return res.status(400).json({ error: "Extrait audio vide." });
    const timestamp = typeof req.body?.timestamp === "string" ? req.body.timestamp : new Date().toISOString();
    const alert = store.addAudio(String(req.params.code), bytes, timestamp, Boolean(req.body?.demo), Date.now(), Boolean(req.body?.scream));
    broadcast(alert);
    broadcastAudio(alert.code, timestamp, base64);
    res.json({ alert });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Audio refusé." });
  }
});

app.post("/api/alerts/:code/pin", (req, res) => {
  try {
    const result = store.applyPin(String(req.params.code), String(req.body?.deviceId ?? ""), String(req.body?.pin ?? ""));
    broadcast(result.alert);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "PIN refusé." });
  }
});

app.post("/api/alerts/:code/ack", (req, res) => {
  try {
    const alert = store.acknowledge(String(req.params.code), String(req.body?.name ?? ""), req.body?.stopEscalation !== false);
    broadcast(alert);
    res.json({ alert });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Acquittement impossible." });
  }
});

app.post("/api/alerts/:code/chat", (req, res) => {
  try {
    const role = req.body?.role;
    const safeRole: ChatMessage["role"] =
      role === "helper" || role === "trusted" || role === "witness" || role === "victim" || role === "system" ? role : "helper";
    const alert = store.chat(String(req.params.code), String(req.body?.author ?? ""), safeRole, String(req.body?.text ?? ""));
    broadcast(alert);
    res.json({ alert });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Message refusé." });
  }
});

app.post("/api/alerts/:code/community", (req, res) => {
  try {
    const alert = store.escalate(String(req.params.code));
    broadcast(alert);
    res.json({ alert });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Escalade impossible." });
  }
});

app.get("/api/alerts/:code/audio/:index", (req, res) => {
  const bytes = store.readAudio(String(req.params.code), Number(req.params.index));
  if (!bytes) return res.status(404).end();
  res.setHeader("content-type", "audio/wav");
  res.send(bytes);
});

app.get("/api/alerts/:code/export", (req, res) => {
  const zip = store.exportZip(String(req.params.code));
  if (!zip) return res.status(404).json({ error: "Dossier introuvable." });
  res.setHeader("content-type", "application/zip");
  res.setHeader("content-disposition", `attachment; filename="preuves-${String(req.params.code)}.zip"`);
  res.send(Buffer.from(zip));
});

app.get("/api/community", (req, res) => {
  const lat = num(req.query.lat) ?? 48.8566;
  const lng = num(req.query.lng) ?? 2.3522;
  res.json(store.community(lat, lng));
});

app.get("/api/helpers", (_req, res) => {
  res.json({ helpers: store.helpers(), places: store.places() });
});

app.post("/api/places", (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const position = coords(body);
  const kind = body.kind;
  if (!position || (kind !== "commerce" && kind !== "association" && kind !== "particulier")) {
    return res.status(400).json({ error: "Lieu incomplet." });
  }
  const place = store.proposePlace({
    name: String(body.name ?? "Lieu proposé").slice(0, 80),
    kind,
    city: String(body.city ?? "").slice(0, 40),
    address: String(body.address ?? "").slice(0, 120),
    details: String(body.details ?? "").slice(0, 280),
    hours: String(body.hours ?? "").slice(0, 80),
    lat: position.lat,
    lng: position.lng,
  });
  res.status(201).json({ place });
});

app.post("/api/places/:id/status", (req, res) => {
  try {
    const status = req.body?.status === "verified" ? "verified" : "pending";
    res.json({ place: store.setPlaceStatus(String(req.params.id), status) });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Statut refusé." });
  }
});

app.post("/api/verification", (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const position = coords(body) ?? { lat: 48.8566, lng: 2.3522, accuracy: 50 };
  const record = store.submitVerification({
    deviceId: String(body.deviceId ?? ""),
    legalName: String(body.legalName ?? "").slice(0, 80),
    phone: String(body.phone ?? "").slice(0, 20),
    selfie: body.selfie === "camera" ? "camera" : "simulation",
    document: body.document === "fichier" ? "fichier" : "simulation",
    lat: position.lat,
    lng: position.lng,
  });
  res.status(201).json({ verification: record });
});

app.get("/api/verification", (req, res) => {
  res.json({ verifications: store.verificationsFor(String(req.query.deviceId ?? "")) });
});

app.post("/api/verification/:id/status", (req, res) => {
  try {
    const status = req.body?.status;
    if (status !== "pending" && status !== "verified" && status !== "reported" && status !== "banned") {
      return res.status(400).json({ error: "Statut inconnu." });
    }
    res.json({ verification: store.setVerificationStatus(String(req.params.id), status) });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Modération impossible." });
  }
});

if (process.env.NODE_ENV === "production") {
  const dist = path.join(root, "dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/ws")) return next();
      res.sendFile(path.join(dist, "index.html"));
    });
  }
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : "Erreur interne.";
  if (!res.headersSent) res.status(500).json({ error: message });
});

const port = Number(process.env.PORT ?? 8787);
server.listen(port, () => {
  console.log(`VigieMorse API sur http://127.0.0.1:${port}`);
});
