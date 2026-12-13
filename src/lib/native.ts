import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { WebPlugin } from "@capacitor/core";

export interface VigieNativePlugin {
  setArmed(options: { armed: boolean }): Promise<{ armed: boolean; platform: string }>;
  advertise(options: { payload: string }): Promise<{ mode: string }>;
  scan(): Promise<{ mode: string }>;
  startWifiDirect(): Promise<{ mode: string; peers?: number }>;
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
  async stop() {}
}

export const VigieNative = registerPlugin<VigieNativePlugin>("VigieNative", {
  web: () => Promise.resolve(new VigieNativeWeb()),
});
