import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LiveCapture } from "@/components/live-capture";
import { analyzeText, chat, getLlmStatus, getSnapshot, streamChat, type LlmStatus, type LiveSnapshot } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getSessionId } from "@/lib/session";

type Msg = { role: "user" | "assistant"; text: string; at?: number };

function formatPercent(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${Math.round(v * 100)}%`;
}

function riskLevel(s: LiveSnapshot | null): string {
  const l = (s?.derived?.risk_level || "UNKNOWN").toString().toUpperCase();
  return l;
}

function riskVariant(level: string) {
  if (level === "HIGH") return "critical" as const;
  if (level === "MODERATE") return "warning" as const;
  if (level === "LOW") return "success" as const;
  return "outline" as const;
}

function parseRetrySeconds(msg: string): number | null {
  if (!msg.startsWith("llm_rate_limited")) return null;
  const parts = msg.split(":");
  if (parts.length < 2) return null;
  const n = Number(parts[1]);
  return Number.isFinite(n) ? n : null;
}

function topEmotions(src: Record<string, any> | null | undefined, keys: string[], topN = 3) {
  const entries = keys
    .map((k) => ({ label: k, value: Number((src as any)?.[k]) }))
    .filter((e) => !Number.isNaN(e.value) && e.value > 0);
  entries.sort((a, b) => b.value - a.value);
  return entries.slice(0, topN);
}

function formatKeyValue(obj: Record<string, any> | null | undefined) {
  if (!obj || typeof obj !== "object") return "—";
  const entries = Object.entries(obj)
    .map(([k, v]) => ({ k, v: Number(v) }))
    .filter((e) => !Number.isNaN(e.v));
  if (!entries.length) return "—";
  entries.sort((a, b) => b.v - a.v);
  return entries.map((e) => `${e.k}=${Math.round(e.v * 100) / 100}`).join(", ");
}

function formatEmotionList(entries: Array<{ label: string; value: number }>) {
  if (!entries.length) return "—";
  return entries.map((e) => `${e.label} ${Math.round(e.value * 100)}%`).join(", ");
}

export function LivePage() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [status, setStatus] = useState<LlmStatus | null>(null);
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const analyzeTimer = useRef<number | null>(null);
  const lastAutoCoachAt = useRef<number>(0);
  const lastRiskLevel = useRef<string>("UNKNOWN");
  const lastAlertCount = useRef<number>(0);
  const rateLimitedUntil = useRef<number>(0);

  const derived = snapshot?.derived;
  const fusedRisk = derived?.risk_score ?? null;
  const fusedLevel = riskLevel(snapshot);
  const confidence = derived?.confidence ?? null;

  const sessionId = (snapshot?.session_id || getSessionId() || "default").toString();

  const tiles = useMemo(() => {
    const s = snapshot;
    return [
      { label: "Text", v: typeof (s as any)?.text?.confidence === "number" ? formatPercent((s as any).text.confidence) : "—" },
      { label: "Audio", v: typeof (s as any)?.audio?.confidence === "number" ? formatPercent((s as any).audio.confidence) : "—" },
      { label: "Video", v: typeof (s as any)?.video?.confidence === "number" ? formatPercent((s as any).video.confidence) : "—" },
      { label: "Fusion Risk Score", v: fusedRisk === null ? "—" : `${Math.round(Number(fusedRisk) * 100)}/100` },
    ];
  }, [snapshot, fusedRisk]);

  const hasAnyTranscript = transcript.trim().length > 0;

  async function refresh() {
    setLoading(true);
    try {
      const [snap, s] = await Promise.all([getSnapshot(), getLlmStatus().catch(() => null)]);
      setApiOk(true);
      setSnapshot(snap);
      if (s) setStatus(s);

      if (typeof (snap as any)?.transcript_text === "string" && (snap as any).transcript_text.length > 0) {
        setTranscript((snap as any).transcript_text);
      }

      const history = ((snap as any).chat_history || []) as any[];
      if (history.length) {
        setMessages(
          history
            .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
            .map((m) => ({ role: m.role, text: m.text, at: Date.now() }))
            .slice(-40)
        );
      } else {
        setMessages([
          {
            role: "assistant",
            text:
              "I’m your support coach. I can respond using only the latest aggregated signals and your text. I’m non-diagnostic and can’t provide medical advice.",
            at: Date.now(),
          },
        ]);
      }
    } catch {
      setApiOk(false);
      setMessages([
        {
          role: "assistant",
          text:
            "I’m your support coach. I can respond using only the latest aggregated signals and your text. I’m non-diagnostic and can’t provide medical advice.",
          at: Date.now(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    if (busy) return;

    if (analyzeTimer.current) window.clearTimeout(analyzeTimer.current);
    analyzeTimer.current = window.setTimeout(() => {
      void submitTranscript(trimmed);
    }, 1200);

    return () => {
      if (analyzeTimer.current) window.clearTimeout(analyzeTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript]);

  function buildChatSummary(next: LiveSnapshot | null, transcriptText: string) {
    const riskScore = next?.derived?.risk_score ?? null;
    const riskLevel = next?.derived?.risk_level ?? "UNKNOWN";
    const confidence = next?.derived?.confidence ?? null;
    const alertsCount = (next?.alerts || []).length;

    const modalityWeights = (next?.explainability as any)?.modality_weights || (next?.fusion as any)?.modality_weights;
    const individualScores = (next?.explainability as any)?.individual_scores || (next?.fusion as any)?.individual_scores;

    const textConf = next?.text?.confidence ?? null;
    const audioConf = next?.audio?.confidence ?? null;
    const videoConf = next?.video?.confidence ?? null;

    const trend = (next?.trend || []) as any[];
    const lastTrend = trend.length ? trend[trend.length - 1] : null;
    const lastTrendScore = typeof lastTrend?.risk_score === "number" ? `${Math.round(lastTrend.risk_score * 100)}/100` : "—";

    const textEmotions = topEmotions(next?.text || {}, ["Sadness", "Fear", "Anger", "Joy", "Neutral", "Disgust", "Surprise"], 3);
    const audioEmotions = topEmotions(next?.audio || {}, ["Calm", "Stressed", "Anxious"], 3);
    const videoEmotions = topEmotions(next?.video || {}, ["Happy", "Sad", "Angry", "Fear", "Surprise", "Disgust", "Neutral"], 3);

    const trimmedTranscript = transcriptText.trim().slice(0, 600);
    const transcriptLine = trimmedTranscript ? `Transcript (trimmed): ${trimmedTranscript}` : "Transcript: —";

    return [
      "Use the following structured dashboard + modality outputs to reply logically and concisely. Non-diagnostic.",
      "",
      `Dashboard: risk_level=${riskLevel}, risk_score=${riskScore === null ? "—" : `${Math.round(Number(riskScore) * 100)}/100`}, confidence=${formatPercent(confidence)}, alerts=${alertsCount}, latest_trend=${lastTrendScore}`,
      `Modality scores: text=${formatPercent(textConf)}, audio=${formatPercent(audioConf)}, video=${formatPercent(videoConf)}`,
      `Modality weights: ${formatKeyValue(modalityWeights)}`,
      `Individual scores: ${formatKeyValue(individualScores)}`,
      `Text outputs: ${formatEmotionList(textEmotions)}`,
      `Audio outputs: ${formatEmotionList(audioEmotions)}`,
      `Video outputs: ${formatEmotionList(videoEmotions)}`,
      transcriptLine,
    ].join("\n");
  }

  async function submitTranscript(text: string, withChatSummary = false) {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    setAnalysisError(null);
    try {
      const next = await analyzeText(t);
      setSnapshot(next);
      void maybeAutoCoach(next);
      if (withChatSummary) {
        const summary = buildChatSummary(next, t);
        await sendChat(summary);
      }
    } catch (e: any) {
      setAnalysisError(typeof e?.message === "string" ? e.message : "analysis_failed");
    } finally {
      setBusy(false);
    }
  }


  async function maybeAutoCoach(next: LiveSnapshot | null) {
    if (!next) return;
    if (status && !status.configured) return;
    if (Date.now() < rateLimitedUntil.current) return;

    const now = Date.now();
    if (now - lastAutoCoachAt.current < 45_000) return;

    const level = riskLevel(next);
    const alertCount = (next.alerts || []).length;

    const prevLevel = lastRiskLevel.current;
    const prevAlertCount = lastAlertCount.current;

    const escalatedRisk = (level === "MODERATE" || level === "HIGH") && level !== prevLevel;
    const moreAlerts = alertCount > prevAlertCount;
    if (!escalatedRisk && !moreAlerts) {
      lastRiskLevel.current = level;
      lastAlertCount.current = alertCount;
      return;
    }

    lastRiskLevel.current = level;
    lastAlertCount.current = alertCount;
    lastAutoCoachAt.current = now;

    await sendChat("__AUTO_COACH__");
  }

  async function sendChat(text: string) {
    const msg = text.trim();
    if (!msg) return;
    const isAuto = msg === "__AUTO_COACH__";

    const now = Date.now();
    if (now < rateLimitedUntil.current) {
      const seconds = Math.max(1, Math.round((rateLimitedUntil.current - now) / 1000));
      setChatError(`AI is rate-limited. Retry in ~${seconds}s.`);
      return;
    }

    setChatError(null);
    setChatBusy(true);
    if (!isAuto) {
      setMessages((m) => [...m.slice(-40), { role: "user", text: msg, at: Date.now() }]);
    }

    const assistantAt = Date.now();
    setMessages((m) => [...m.slice(-40), { role: "assistant", text: "", at: assistantAt }]);

    try {
      let buffer = "";
      await streamChat(msg, (chunk) => {
        buffer += chunk;
        setMessages((m) =>
          m.map((item) => (item.at === assistantAt && item.role === "assistant" ? { ...item, text: buffer } : item))
        );
      });
    } catch (e: any) {
      const m = typeof e?.message === "string" ? e.message : "chat_failed";
      if (m === "llm_not_configured") {
        setChatError("AI is not configured. Install Ollama, pull a model, and restart the backend (see README).");
      } else if (m === "llm_unavailable") {
        setChatError("AI service not reachable. Start Ollama (http://127.0.0.1:11434) and ensure a model is pulled.");
      } else if (m === "llm_insufficient_memory") {
        setChatError("Selected AI model is too large for available RAM. Use a smaller Ollama model (e.g., qwen2.5:1.5b-instruct) and update OLLAMA_MODEL in backend/.env.");
      } else if (m === "llm_model_not_found") {
        setChatError("AI model not found in Ollama. Run: ollama pull llama3.1:8b (or update OLLAMA_MODEL).");
      } else if (m.startsWith("llm_rate_limited")) {
        const s = parseRetrySeconds(m);
        const seconds = s ? Math.max(1, Math.round(s)) : 30;
        rateLimitedUntil.current = Date.now() + seconds * 1000;
        setChatError(`AI is rate-limited. Retry in ~${seconds}s.`);
      } else if (m === "api_unreachable") {
        setChatError("Backend not reachable. Check Settings → API base and ensure backend is running.");
      } else {
        setChatError("Assistant unavailable right now. Please retry.");
      }
    } finally {
      setChatBusy(false);
    }
  }

  async function sendFromInput() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    await sendChat(text);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-lg font-semibold">Live Monitoring</div>
          <div className="text-sm text-muted-foreground">
            Real-time capture → fusion → trends, with a supportive coach (non-diagnostic).
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <div className="rounded-md border border-border/70 bg-secondary/10 px-2 py-1">
              Session: <span className="font-medium text-foreground">{sessionId}</span>
            </div>
            <Link className="underline underline-offset-4 hover:text-foreground" to="/sessions">
              Manage sessions
            </Link>
            <span className="text-muted-foreground">•</span>
            <Link className="underline underline-offset-4 hover:text-foreground" to="/settings">
              Settings
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={apiOk === false ? "critical" : "outline"}>{apiOk === false ? "Backend: Off" : "Backend: On"}</Badge>
          <Badge variant={riskVariant(fusedLevel)}>{fusedLevel}</Badge>
          <Badge variant="outline">Confidence {formatPercent(confidence)}</Badge>
          <Badge variant="outline">AI {status ? (status.configured ? "On" : "Off") : "—"}</Badge>
          <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-border bg-secondary/10 p-3">
            <div className="text-xs text-muted-foreground">{t.label}</div>
            <div className="mt-1 text-base font-semibold">{t.v}</div>
          </div>
        ))}
      </div>

      {apiOk === false ? (
        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle>Backend not reachable</CardTitle>
            <CardDescription>
              Start the backend on <span className="font-medium">127.0.0.1:8000</span> or update API base in Settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={() => void refresh()} disabled={loading}>
              {loading ? "Retrying…" : "Retry"}
            </Button>
            <Button asChild variant="outline">
              <Link to="/settings">Open Settings</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-3">
          <LiveCapture
            showTranscript={false}
            onTranscript={(t) => {
              setTranscript((prev) => `${prev} ${t}`.replace(/\s+/g, " ").trim());
            }}
            onSnapshot={(s) => {
              setSnapshot(s);
              setApiOk(true);
            }}
          />

          <Card className="bg-card/60">
            <CardHeader>
              <CardTitle>Live Transcript</CardTitle>
              <CardDescription>Transcript updates automatically; you can also edit and re-run analysis.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder="Live transcript…" />

              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void submitTranscript(transcript, true)} disabled={busy || !hasAnyTranscript}>
                  {busy ? "Analyzing…" : "Analyze Now"}
                </Button>
                <Button variant="outline" onClick={() => setTranscript("")}>Clear</Button>
                <Button
                  variant="outline"
                  onClick={() => void sendChat("Using the latest signals + transcript, give 3 concise grounding steps. Non-diagnostic.")}
                  disabled={chatBusy || !hasAnyTranscript}
                >
                  Coach: Grounding
                </Button>
              </div>

              <div className="rounded-xl border border-border bg-secondary/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium">Recent events</div>
                  <div className="text-xs text-muted-foreground">{(snapshot?.alerts || []).length} alerts</div>
                </div>
                <div className="mt-2 space-y-2">
                  {(snapshot?.alerts || []).length === 0 ? (
                    <div className="text-sm text-muted-foreground">No alerts yet. Start capture to begin analysis.</div>
                  ) : (
                    (snapshot?.alerts || [])
                      .slice(-6)
                      .reverse()
                      .map((a: any, idx: number) => (
                        <div key={idx} className="rounded-lg border border-border/60 bg-background/30 p-2 text-sm">
                          <div className="text-xs text-muted-foreground">Alert</div>
                          <div className="mt-1 whitespace-pre-wrap leading-6">
                            {typeof a === "string" ? a : (a?.message || a?.type || JSON.stringify(a))}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {analysisError && <div className="text-sm text-destructive">{analysisError}</div>}
            </CardContent>
          </Card>
        </div>

        <Card className="bg-card/60">
          <CardHeader>
            <CardTitle>AI Support Coach</CardTitle>
            <CardDescription>Text-only conversation using aggregated signals (non-diagnostic).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {chatError && <div className="text-sm text-destructive">{chatError}</div>}

            <div className="max-h-[420px] space-y-2 overflow-auto rounded-lg border border-border bg-secondary/10 p-3">
              {messages.map((m, idx) => (
                <div
                  key={`${m.at || 0}-${idx}`}
                  className={
                    m.role === "user"
                      ? "ml-auto w-[92%] rounded-lg bg-primary/15 p-3 text-sm"
                      : "mr-auto w-[92%] rounded-lg bg-secondary/30 p-3 text-sm"
                  }
                >
                  <div className="mb-1 text-xs text-muted-foreground">{m.role === "user" ? "You" : "Coach"}</div>
                  <div className="whitespace-pre-wrap leading-6">{m.text}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask for a grounding exercise, next steps, or a reflection…"
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={sendFromInput} disabled={chatBusy || input.trim().length === 0}>
                  {chatBusy ? "Thinking…" : "Send"}
                </Button>
                <Button variant="outline" onClick={() => setMessages([])} disabled={chatBusy}>
                  Clear Chat
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void sendChat("Give me a 60–90 second breathing exercise step-by-step. Non-diagnostic.")}
                  disabled={chatBusy}
                >
                  Quick: Breathing
                </Button>
              </div>
              <div className="rounded-lg border border-border bg-secondary/10 p-2 text-xs text-muted-foreground">
                Coach uses only: risk level/score, confidence, alerts, recent trend + your text. No raw audio/video is sent.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-xs text-muted-foreground">
        This is a supportive, non-diagnostic research demo. It does not provide medical diagnosis.
      </div>

    </div>
  );
}
