import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { WebPlugin } from "@capacitor/core";

export interface VigieNativePlugin {
  setArmed(options: { armed: boolean }): Promise<{ armed: boolean; platform: string }>;
  advertise(options: { payload: string }): Promise<{ mode: string }>;
  scan(): Promise<{ mode: string }>;
  startWifiDirect(): Promise<{ mode: string; peers?: number }>;
  placeCall(options: { number: string; allow: boolean }): Promise<{ status: string }>;
  sendSms(options: { number: string; body: string; allow: boolean }): Promise<{ status: string }>;
  startListening(): Promise<{ status: string }>;
  probeRoot(): Promise<{ rooted: boolean }>;
  startAware(): Promise<{ mode: string }>;
  stop(): Promise<void>;
  addListener(eventName: "trigger" | "mesh" | "peer", listenerFunc: (event: { payload?: string; source?: string; transport?: string; name?: string }) => void): Promise<PluginListenerHandle>;
}

class VigieNativeWeb extends WebPlugin implements VigieNativePlugin {
  async setArmed(options: { armed: boolean }) {
    return { armed: options.armed, platform: "web" };
  }
  async advertise() {
    return { mode: "simulation" };
  }
  async scan() {
    return { mode: "simulation" };
  }
  async startWifiDirect() {
    return { mode: "simulation", peers: 0 };
  }
  async placeCall() {
    return { status: "unavailable" };
  }
  async sendSms() {
    return { status: "unavailable" };
  }
  async startListening() {
    return { status: "unavailable" };
  }
  async probeRoot() {
    return { rooted: false };
  }
  async startAware() {
    return { mode: "unavailable" };
  }
  async stop() {}
}

export const VigieNative = registerPlugin<VigieNativePlugin>("VigieNative", {
  web: () => Promise.resolve(new VigieNativeWeb()),
});
