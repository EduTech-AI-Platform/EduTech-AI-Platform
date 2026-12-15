import type { MonitoringAlertMessage } from "@/features/testmanagement/types/monitoring-session";

interface StompClientOptions {
  token: string;
  monitoringIds: string[];
  onAlert: (message: MonitoringAlertMessage) => void;
  onConnect?: () => void;
  onClose: () => void;
}

interface StompClient {
  disconnect: () => void;
}

function getMonitoringWebSocketUrl(): string {
  const gatewayUrl = new URL(import.meta.env.VITE_API_URL || "/api", window.location.origin);
  const url = new URL("/ws/monitoring", gatewayUrl.origin);
  url.protocol = gatewayUrl.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

function sendFrame(socket: WebSocket, command: string, headers: Record<string, string>, body = "") {
  if (socket.readyState !== WebSocket.OPEN) return;
  const headerLines = Object.entries(headers).map(([name, value]) => name + ":" + value).join("\n");
  socket.send(command + "\n" + headerLines + "\n\n" + body + "\u0000");
}

function readFrame(frame: string): { command: string; body: string } | null {
  const cleanedFrame = frame.replace(/^\n+/, "").replace(/\r/g, "");
  if (!cleanedFrame) return null;
  const separator = cleanedFrame.indexOf("\n\n");
  if (separator < 0) return null;
  const headerBlock = cleanedFrame.slice(0, separator);
  const body = cleanedFrame.slice(separator + 2);
  const command = headerBlock.split("\n", 1)[0];
  return command ? { command, body } : null;
}

export function connectMonitoringAlerts({ token, monitoringIds, onAlert, onConnect, onClose }: StompClientOptions): StompClient {
  const socket = new WebSocket(getMonitoringWebSocketUrl());
  let connected = false;
  let closed = false;
  let inboundBuffer = "";
  const heartbeat = window.setInterval(() => {
    if (connected && socket.readyState === WebSocket.OPEN) socket.send("\n");
  }, 10_000);

  const closeOnce = () => {
    if (closed) return;
    closed = true;
    window.clearInterval(heartbeat);
    onClose();
  };

  socket.addEventListener("open", () => {
    sendFrame(socket, "CONNECT", {
      "accept-version": "1.2",
      host: window.location.host,
      "heart-beat": "10000,10000",
      Authorization: "Bearer " + token,
    });
  });

  socket.addEventListener("message", (event: MessageEvent<string>) => {
    inboundBuffer += event.data;
    const frames = inboundBuffer.split("\u0000");
    inboundBuffer = frames.pop() ?? "";

    for (const rawFrame of frames) {
      const frame = readFrame(rawFrame);
      if (!frame) continue;

      if (frame.command === "CONNECTED") {
        connected = true;
        onConnect?.();
        sendFrame(socket, "SUBSCRIBE", {
          id: "monitoring-alerts",
          destination: "/user/queue/monitoring-alerts",
          ack: "auto",
        });
        monitoringIds.forEach((monitoringId, index) => {
          sendFrame(socket, "SEND", {
            destination: "/app/monitoring/" + monitoringId + "/subscribe",
            "content-length": "0",
            id: "monitoring-subscription-" + index,
          });
        });
      } else if (frame.command === "MESSAGE") {
        try {
          const message = JSON.parse(frame.body) as MonitoringAlertMessage;
          if (message && typeof message.monitoringId === "string") onAlert(message);
        } catch {
          // Ignore malformed broker messages; the REST polling path remains authoritative.
        }
      } else if (frame.command === "ERROR") {
        socket.close();
      }
    }
  });

  socket.addEventListener("error", () => socket.close());
  socket.addEventListener("close", closeOnce);

  return {
    disconnect: () => {
      if (connected && socket.readyState === WebSocket.OPEN) {
        monitoringIds.forEach((monitoringId) => {
          sendFrame(socket, "SEND", {
            destination: "/app/monitoring/" + monitoringId + "/unsubscribe",
            "content-length": "0",
          });
        });
        sendFrame(socket, "DISCONNECT", {});
      }
      socket.close();
      closeOnce();
    },
  };
}
