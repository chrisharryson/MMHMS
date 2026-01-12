export type GeminiStatus = {
  configured: boolean;
  source: "env" | "stored" | "none";
  model: string;
};

export type LiveSnapshot = {
  transcript_text?: string | null;
  chat_history?: Array<{ role: string; text: string; at?: string }> | null;
  text: any | null;
  audio: any | null;
  video: any | null;
  fusion: any | null;
  derived?: {
    risk_score?: number | null;
    risk_level?: string;
    confidence?: number | null;
  };
  alerts?: any[];
  trend?: any[];
  explainability?: any;
};

// On Windows, "localhost" can resolve to IPv6 (::1) first.
// Our dev backend commonly binds to 127.0.0.1, so prefer it by default.
const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export function getApiBase(): string {
  const stored = localStorage.getItem("mmhms.apiBase");
  // Smooth upgrade path from older defaults.
  if (stored === "http://localhost:8000") {
    localStorage.setItem("mmhms.apiBase", DEFAULT_API_BASE);
    return DEFAULT_API_BASE;
  }
  return stored || DEFAULT_API_BASE;
}

export function setApiBase(value: string) {
  localStorage.setItem("mmhms.apiBase", value);
}

export async function getGeminiStatus(): Promise<GeminiStatus> {
  const r = await fetch(`${getApiBase()}/settings/gemini`);
  if (!r.ok) throw new Error("gemini_status_failed");
  return r.json();
}

export async function setGeminiKey(apiKey: string): Promise<GeminiStatus> {
  const r = await fetch(`${getApiBase()}/settings/gemini`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (!r.ok) throw new Error("gemini_key_rejected");
  return r.json();
}

export async function getSnapshot(): Promise<LiveSnapshot> {
  const r = await fetch(`${getApiBase()}/snapshot`);
  if (!r.ok) throw new Error("snapshot_failed");
  return r.json();
}

export async function analyzeText(text: string): Promise<LiveSnapshot> {
  const r = await fetch(`${getApiBase()}/analyze/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!r.ok) throw new Error("analyze_text_failed");
  return r.json();
}

export async function streamAudio(blob: Blob): Promise<LiveSnapshot> {
  const fd = new FormData();
  fd.append("file", blob, "audio.webm");
  const r = await fetch(`${getApiBase()}/stream/audio`, { method: "POST", body: fd });
  if (!r.ok) throw new Error("stream_audio_failed");
  return r.json();
}

export async function streamVideo(blob: Blob): Promise<LiveSnapshot> {
  const fd = new FormData();
  fd.append("file", blob, "video.webm");
  const r = await fetch(`${getApiBase()}/stream/video`, { method: "POST", body: fd });
  if (!r.ok) throw new Error("stream_video_failed");
  return r.json();
}

export async function chat(message: string): Promise<{ reply: string; safety: any }> {
  const r = await fetch(`${getApiBase()}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!r.ok) {
    try {
      const data = await r.json();
      const detail = typeof data?.detail === "string" ? data.detail : "chat_failed";
      throw new Error(detail);
    } catch {
      throw new Error("chat_failed");
    }
  }
  return r.json();
}
