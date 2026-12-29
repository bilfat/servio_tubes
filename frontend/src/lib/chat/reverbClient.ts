import Pusher from "pusher-js";

let pusherInstance: Pusher | null = null;
let lastResolvedSignature = "";
let currentReverbConnected = false;
const connectionListeners = new Set<(connected: boolean) => void>();

function notifyConnectionListeners(connected: boolean) {
  if (currentReverbConnected === connected) return;
  currentReverbConnected = connected;
  connectionListeners.forEach((listener) => {
    try {
      listener(connected);
    } catch {
      // Ignore subscriber callback errors
    }
  });
}

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]"
  );
}

export interface ResolvedReverbConfig {
  key: string;
  host: string;
  port: number;
  scheme: "ws" | "wss";
}

export function resolveReverbConfig(): ResolvedReverbConfig | null {
  if (typeof window === "undefined") return null;

  const key = (
    process.env.NEXT_PUBLIC_REVERB_KEY || "servio-chat-key-2026"
  ).trim();
  const browserIsLocal = isLocalHostname(window.location.hostname || "");

  const explicitHost = (process.env.NEXT_PUBLIC_REVERB_HOST || "").trim();
  const explicitPortRaw = (process.env.NEXT_PUBLIC_REVERB_PORT || "").trim();
  const explicitSchemeRaw = (process.env.NEXT_PUBLIC_REVERB_SCHEME || "")
    .trim()
    .toLowerCase();

  let host = explicitHost;
  let scheme: "ws" | "wss" =
    explicitSchemeRaw === "wss" || explicitSchemeRaw === "ws"
      ? explicitSchemeRaw
      : window.location.protocol === "https:"
        ? "wss"
        : "ws";
  let port = explicitPortRaw ? Number(explicitPortRaw) : NaN;

  if (!host) {
    const gatewayRaw = (
      process.env.NEXT_PUBLIC_BACKEND_GATEWAY_URL ||
      (browserIsLocal ? "" : "https://servio-tubes.ethiodeploy.app")
    ).trim();

    if (gatewayRaw) {
      try {
        const parsed = new URL(gatewayRaw);
        host = parsed.hostname;
        if (!explicitSchemeRaw) {
          scheme = parsed.protocol === "https:" ? "wss" : "ws";
        }
        if (!Number.isFinite(port) || port <= 0) {
          if (parsed.port) {
            port = Number(parsed.port);
          } else {
            port = scheme === "wss" ? 443 : 80;
          }
        }
      } catch {
        host = "";
      }
    }
  }

  if (!host && browserIsLocal) {
    host = "127.0.0.1";
    scheme = "ws";
    port = 8089;
  }

  if (!host) return null;

  // Never dial localhost/127.0.0.1 from a remote production browser origin.
  if (!browserIsLocal && isLocalHostname(host)) {
    return null;
  }

  if (!Number.isFinite(port) || port <= 0) {
    port =
      scheme === "wss" ? 443 : browserIsLocal && isLocalHostname(host) ? 8089 : 80;
  }

  return { key, host, port, scheme };
}

export function isReverbConnected(): boolean {
  if (!pusherInstance) return false;
  return pusherInstance.connection?.state === "connected" || currentReverbConnected;
}

export function onReverbConnectionChange(
  listener: (connected: boolean) => void
): () => void {
  connectionListeners.add(listener);
  try {
    listener(isReverbConnected());
  } catch {
    // Ignore initial listener error
  }
  return () => {
    connectionListeners.delete(listener);
  };
}

export function getReverbClient(): Pusher | null {
  const config = resolveReverbConfig();
  if (!config) return null;

  const signature = `${config.scheme}://${config.host}:${config.port}/${config.key}`;
  if (pusherInstance && lastResolvedSignature !== signature) {
    try {
      pusherInstance.disconnect();
    } catch {
      // Ignore cleanup error
    }
    pusherInstance = null;
    notifyConnectionListeners(false);
  }

  if (!pusherInstance) {
    lastResolvedSignature = signature;
    const isSecure = config.scheme === "wss";
    const instance = new Pusher(config.key, {
      wsHost: config.host,
      wsPort: config.port,
      wssPort: config.port,
      forceTLS: isSecure,
      disableStats: true,
      enabledTransports: isSecure ? ["wss", "ws"] : ["ws", "wss"],
      cluster: "mt1",
    });

    instance.connection.bind("state_change", (states: { current: string }) => {
      notifyConnectionListeners(states?.current === "connected");
    });
    instance.connection.bind("connected", () => {
      notifyConnectionListeners(true);
    });
    instance.connection.bind("disconnected", () => {
      notifyConnectionListeners(false);
    });
    instance.connection.bind("unavailable", () => {
      notifyConnectionListeners(false);
    });
    instance.connection.bind("failed", () => {
      notifyConnectionListeners(false);
    });
    instance.connection.bind("error", () => {
      if (instance.connection?.state !== "connected") {
        notifyConnectionListeners(false);
      }
    });

    pusherInstance = instance;
  }

  return pusherInstance;
}
