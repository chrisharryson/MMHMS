export type LlmStatus = {
  configured: boolean;
  source: "env" | "none" | "local";
  provider: string;
  model: string;
  base_url?: string | null;
};

export type LiveSnapshot = {
  session_id?: string | null;
  updated_at?: string | null;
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

export type SessionSummary = {
  session_id: string;
  created_at: string;
  updated_at: string;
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

function getSessionHeader(): Record<string, string> {
  try {
    const sessionId = localStorage.getItem("mmhms.sessionId") || "default";
    return { "X-MMHMS-Session": sessionId };
  } catch {
    return { "X-MMHMS-Session": "default" };
  }
}

async function safeReadErrorDetail(r: Response): Promise<{ detail: string; retryAfter?: string } | null> {
  const retryAfter = r.headers.get("Retry-After") || undefined;
  try {
    const data = await r.json();
    const detail = typeof (data as any)?.detail === "string" ? (data as any).detail : "request_failed";
    return { detail, retryAfter };
  } catch {
    try {
      const text = await r.text();
      return { detail: text ? "request_failed" : "request_failed", retryAfter };
    } catch {
      return { detail: "request_failed", retryAfter };
    }
  }
}

export async function getLlmStatus(): Promise<LlmStatus> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/settings/llm`, { headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("llm_status_failed");
  return r.json();
}

export async function getSnapshot(): Promise<LiveSnapshot> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/snapshot`, { headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("snapshot_failed");
  return r.json();
}

export async function analyzeText(text: string): Promise<LiveSnapshot> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/analyze/text`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getSessionHeader() },
      body: JSON.stringify({ text }),
    });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("analyze_text_failed");
  return r.json();
}

export async function streamAudio(blob: Blob): Promise<LiveSnapshot> {
  const fd = new FormData();
  fd.append("file", blob, "audio.webm");
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/stream/audio`, { method: "POST", body: fd, headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("stream_audio_failed");
  return r.json();
}

export async function streamVideo(blob: Blob): Promise<LiveSnapshot> {
  const fd = new FormData();
  fd.append("file", blob, "video.webm");
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/stream/video`, { method: "POST", body: fd, headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("stream_video_failed");
  return r.json();
}

export async function uploadVideoForAnalysis(file: File): Promise<LiveSnapshot> {
  const fd = new FormData();
  fd.append("file", file, file.name || "upload.webm");
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/upload/video`, { method: "POST", body: fd });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("upload_video_failed");
  return r.json();
}

export async function chat(message: string): Promise<{ reply: string; safety: any }> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getSessionHeader() },
      body: JSON.stringify({ message }),
    });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) {
    const err = await safeReadErrorDetail(r);
    const detail = err?.detail || "chat_failed";
    if (detail === "llm_rate_limited" && err?.retryAfter) {
      throw new Error(`llm_rate_limited:${err.retryAfter}`);
    }
    throw new Error(detail);
  }
  return r.json();
}

export async function streamChat(message: string, onChunk: (chunk: string) => void): Promise<void> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getSessionHeader() },
      body: JSON.stringify({ message }),
    });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) {
    const err = await safeReadErrorDetail(r);
    const detail = err?.detail || "chat_failed";
    if (detail === "llm_rate_limited" && err?.retryAfter) {
      throw new Error(`llm_rate_limited:${err.retryAfter}`);
    }
    throw new Error(detail);
  }

  const reader = r.body?.getReader();
  if (!reader) throw new Error("chat_failed");
  const decoder = new TextDecoder();

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      const chunk = decoder.decode(value, { stream: true });
      if (chunk) onChunk(chunk);
    }
  }
}

export async function listSessions(): Promise<SessionSummary[]> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/sessions`, { headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("sessions_list_failed");
  const data = await r.json();
  return Array.isArray((data as any)?.sessions) ? ((data as any).sessions as SessionSummary[]) : [];
}

export async function createSession(): Promise<SessionSummary> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/sessions`, { method: "POST", headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("session_create_failed");
  const data = await r.json();
  return {
    session_id: (data as any)?.session_id,
    created_at: (data as any)?.created_at,
    updated_at: (data as any)?.created_at,
  };
}

export async function resetSession(sessionId: string): Promise<{ session_id: string; updated_at: string }> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/sessions/${encodeURIComponent(sessionId)}/reset`, {
      method: "POST",
      headers: { ...getSessionHeader() },
    });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("session_reset_failed");
  return r.json();
}

export async function deleteSession(sessionId: string): Promise<void> {
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
      headers: { ...getSessionHeader() },
    });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) {
    const err = await safeReadErrorDetail(r);
    throw new Error(err?.detail || "session_delete_failed");
  }
}

export async function exportReport(sessionId?: string): Promise<any> {
  const path = sessionId
    ? `/reports/${encodeURIComponent(sessionId)}/export`
    : "/reports/export";
  let r: Response;
  try {
    r = await fetch(`${getApiBase()}${path}`, { headers: { ...getSessionHeader() } });
  } catch {
    throw new Error("api_unreachable");
  }
  if (!r.ok) throw new Error("report_export_failed");
  return r.json();
}
