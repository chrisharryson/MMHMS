import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getSnapshot, type LiveSnapshot } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Gauge, MessageSquareText, Siren, Waves } from "lucide-react";

function formatPercent(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${Math.round(v * 100)}%`;
}

function clamp01(v: number) {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function compactNumber(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(Math.round(v));
}

function stdDev(values: number[]) {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function topEmotions(src: Record<string, any>, keys: string[], topN = 3) {
  const entries = keys
    .map((k) => ({ label: k, value: Number(src?.[k]) }))
    .filter((e) => !Number.isNaN(e.value) && e.value > 0);
  entries.sort((a, b) => b.value - a.value);
  return entries.slice(0, topN);
}

function formatCount(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${Math.round(v)}`;
}

function riskBadgeVariant(level: string | undefined) {
  const l = (level || "").toUpperCase();
  if (l === "HIGH") return "critical" as const;
  if (l === "MODERATE") return "warning" as const;
  if (l === "MILD") return "outline" as const;
  if (l === "LOW") return "success" as const;
  return "outline" as const;
}

function nonDiagnosticSummary(level: string | undefined) {
  const l = (level || "UNKNOWN").toUpperCase();
  if (l === "HIGH") {
    return "Signals look elevated right now. This is not a diagnosis. Consider pausing, breathing, and reaching out to a trusted person or a professional if you feel unsafe.";
  }
  if (l === "MODERATE") {
    return "Some signals appear elevated. This is not a diagnosis. Consider short grounding exercises, hydration, and checking in with your support network.";
  }
  if (l === "MILD") {
    return "Signals look mildly elevated. This is not a diagnosis. Consider light stress-management and sleep hygiene.";
  }
  if (l === "LOW") {
    return "Signals look low right now. This is not a diagnosis. Maintain healthy habits and keep monitoring if needed.";
  }
  return "Not enough data to summarize reliably yet. This is not a diagnosis.";
}

function TrendChart({ points }: { points: Array<{ t: string; risk_score: number }> }) {
  const w = 720;
  const h = 180;
  const pad = 12;

  const { line, area } = useMemo(() => {
    if (points.length < 2) return { line: "", area: "" };
    const xs = points.map((_, i) => i);
    const minX = 0;
    const maxX = Math.max(...xs);
    const minY = 0;
    const maxY = 1;

    const xScale = (x: number) => {
      if (maxX === minX) return pad;
      return pad + ((x - minX) / (maxX - minX)) * (w - pad * 2);
    };
    const yScale = (y: number) => {
      const clamped = Math.max(0, Math.min(1, y));
      return pad + (1 - (clamped - minY) / (maxY - minY)) * (h - pad * 2);
    };

    const linePath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(i).toFixed(1)} ${yScale(p.risk_score).toFixed(1)}`)
      .join(" ");

    const areaPath = `${linePath} L ${xScale(points.length - 1).toFixed(1)} ${(h - pad).toFixed(1)} L ${xScale(0).toFixed(1)} ${(h - pad).toFixed(1)} Z`;

    return { line: linePath, area: areaPath };
  }, [points]);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[180px] w-full rounded-xl border border-border bg-secondary/20">
      <defs>
        <linearGradient id="mmhmsTrendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.18" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <path d={area} fill="url(#mmhmsTrendFill)" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth={2.5} opacity={0.9} />

      {/* Grid */}
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="currentColor" opacity={0.18} />
      <line x1={pad} y1={pad} x2={pad} y2={h - pad} stroke="currentColor" opacity={0.18} />
      <line x1={pad} y1={(h / 2).toFixed(1) as any} x2={w - pad} y2={(h / 2).toFixed(1) as any} stroke="currentColor" opacity={0.08} />
    </svg>
  );
}

function GaugeRing({ value, label }: { value: number | null | undefined; label: string }) {
  const v = value === null || value === undefined ? null : clamp01(Number(value));
  const size = 120;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = v === null ? 0 : v;
  const dash = c * progress;

  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="text-primary">
          <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke} opacity={0.12} fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="currentColor"
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            opacity={0.9}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <div className="text-xl font-semibold text-foreground">{v === null ? "—" : `${Math.round(v * 100)}`}</div>
            <div className="text-[11px] text-muted-foreground">/ 100</div>
          </div>
        </div>
      </div>

      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">0 → 100 normalized</div>
      </div>
    </div>
  );
}

function MiniStat({
  title,
  value,
  icon,
  hint,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  hint?: string;
}) {
  return (
    <Card className="bg-card/70 shadow-soft">
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{title}</div>
          <div className="mt-1 text-xl font-semibold tracking-tight text-foreground">{value}</div>
          {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
        </div>
        <div className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary/30 text-muted-foreground">{icon}</div>
      </CardContent>
    </Card>
  );
}

function BarList({
  title,
  subtitle,
  entries,
}: {
  title: string;
  subtitle: string;
  entries: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(0.000001, ...entries.map((e) => e.value));
  return (
    <Card className="bg-card/70 shadow-soft">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length ? (
          <div className="space-y-2">
            {entries.map((e) => (
              <div key={e.label} className="grid grid-cols-[80px_1fr_auto] items-center gap-3">
                <div className="truncate text-xs text-muted-foreground">{e.label}</div>
                <div className="h-2 overflow-hidden rounded-full border border-border bg-secondary/20">
                  <div className="h-full bg-primary/70" style={{ width: `${(e.value / max) * 100}%` }} />
                </div>
                <div className="text-xs text-muted-foreground">{formatPercent(clamp01(e.value))}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">—</div>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const s = await getSnapshot();
      setSnapshot(s);
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "snapshot_failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 2500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const riskScore = snapshot?.derived?.risk_score ?? null;
  const riskLevel = snapshot?.derived?.risk_level ?? "UNKNOWN";
  const confidence = snapshot?.derived?.confidence ?? null;

  const lastPointAt = useMemo(() => {
    const raw = (snapshot?.trend || []) as any[];
    const last = raw.length ? raw[raw.length - 1] : null;
    const t = typeof last?.t === "string" ? last.t : null;
    if (!t) return null;
    const d = new Date(t);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }, [snapshot]);

  const modalityCount = useMemo(() => {
    let c = 0;
    if (snapshot?.text) c++;
    if (snapshot?.audio) c++;
    if (snapshot?.video) c++;
    return c;
  }, [snapshot]);

  const alertCount = (snapshot?.alerts || []).length;
  const chatCount = (snapshot?.chat_history || []).length;

  const trendPoints = useMemo(() => {
    const raw = (snapshot?.trend || []) as any[];
    return raw
      .map((p) => ({ t: String(p?.t || ""), risk_score: Number(p?.risk_score ?? 0) }))
      .filter((p) => !Number.isNaN(p.risk_score));
  }, [snapshot]);

  const modalityWeights = useMemo(() => {
    const w = (snapshot?.explainability as any)?.modality_weights;
    if (!w || typeof w !== "object") return [] as Array<{ label: string; value: number }>;
    const entries = Object.entries(w)
      .map(([k, v]) => ({ label: k, value: Number(v) }))
      .filter((e) => !Number.isNaN(e.value));
    entries.sort((a, b) => b.value - a.value);
    return entries;
  }, [snapshot]);

  const textConfidence = snapshot?.text?.confidence ?? null;
  const audioConfidence = snapshot?.audio?.confidence ?? null;
  const videoConfidence = snapshot?.video?.confidence ?? null;

  const textWordCount = useMemo(() => {
    const t = snapshot?.transcript_text || "";
    const cleaned = t.trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).length;
  }, [snapshot]);

  const asrWordCount = textWordCount;

  const audioSnrProxy = useMemo(() => {
    const c = typeof audioConfidence === "number" ? audioConfidence : null;
    if (c === null) return { label: "—", level: "muted" } as const;
    if (c >= 0.7) return { label: "High", level: "success" } as const;
    if (c >= 0.4) return { label: "Medium", level: "warning" } as const;
    return { label: "Low", level: "critical" } as const;
  }, [audioConfidence]);

  const faceDetectionRate = useMemo(() => {
    const faces = Number(snapshot?.video?.faces_detected ?? (snapshot?.fusion as any)?.details?.video_details?.faces_detected ?? NaN);
    const frames = Number(snapshot?.video?.frames_analyzed ?? (snapshot?.fusion as any)?.details?.video_details?.frames_analyzed ?? NaN);
    if (!Number.isFinite(faces) || !Number.isFinite(frames) || frames <= 0) return null;
    return faces / frames;
  }, [snapshot]);

  const volatility = useMemo(() => {
    const recent = trendPoints.slice(-20).map((p) => p.risk_score).filter((v) => Number.isFinite(v));
    return stdDev(recent);
  }, [trendPoints]);

  const volatilityLabel = useMemo(() => {
    if (!trendPoints.length) return "—";
    if (volatility < 0.08) return "Low volatility (stable)";
    if (volatility < 0.16) return "Moderate volatility";
    return "High volatility (unstable trend)";
  }, [volatility, trendPoints.length]);

  const alertSummary = useMemo(() => {
    const alerts = (snapshot?.alerts || []) as Array<any>;
    const counts = { low: 0, medium: 0, high: 0, critical: 0 };
    let lastAt: string | null = null;
    alerts.forEach((a) => {
      const sev = String(a?.severity || "").toLowerCase();
      if (sev.includes("critical")) counts.critical += 1;
      else if (sev.includes("high")) counts.high += 1;
      else if (sev.includes("medium")) counts.medium += 1;
      else if (sev.includes("low") || sev.includes("info")) counts.low += 1;
      const at = a?.at || a?.timestamp || a?.time || null;
      if (typeof at === "string") lastAt = at;
    });
    return { counts, lastAt };
  }, [snapshot]);

  const textEmotions = useMemo(() => topEmotions(snapshot?.text || {}, ["Sadness", "Fear", "Anger", "Joy", "Neutral", "Disgust", "Surprise"], 3), [snapshot]);
  const audioEmotions = useMemo(() => topEmotions(snapshot?.audio || {}, ["Calm", "Stressed", "Anxious"], 3), [snapshot]);
  const videoEmotions = useMemo(() => topEmotions(snapshot?.video || {}, ["Happy", "Sad", "Angry", "Fear", "Surprise", "Disgust", "Neutral"], 3), [snapshot]);

  const explainabilitySummary = useMemo(() => {
    const notes: string[] = [];
    const ling = (snapshot?.text?.linguistic_features || (snapshot?.fusion as any)?.details?.text_details?.linguistic_markers) as any;
    if (ling) {
      const fp = Number(ling?.first_person_ratio);
      const neg = Number(ling?.negative_word_ratio);
      const abs = Number(ling?.absolutist_ratio ?? ling?.absolute_thinking);
      if (Number.isFinite(neg) && neg >= 0.05) notes.push("Negative sentiment density is elevated");
      if (Number.isFinite(fp) && fp >= 0.12) notes.push("First-person focus is elevated");
      if (Number.isFinite(abs) && abs >= 0.03) notes.push("Cognitive distortion cues are present");
    }

    const audioFeat = (snapshot?.audio?.acoustic_features || (snapshot?.fusion as any)?.details?.audio_details?.acoustic_features) as any;
    if (audioFeat) {
      const pitch = Number(audioFeat?.pitch_mean);
      const energy = Number(audioFeat?.energy_mean);
      const zcr = Number(audioFeat?.voice_quality);
      if (Number.isFinite(pitch)) notes.push("Pitch variance shows noticeable fluctuation");
      if (Number.isFinite(energy) && energy < 0.04) notes.push("Energy levels appear reduced");
      if (Number.isFinite(zcr) && zcr > 0.08) notes.push("Voice quality indicates tension or instability");
    }

    if (typeof faceDetectionRate === "number" && faceDetectionRate < 0.35) notes.push("Reduced facial activity detected");
    const negEmotion = Number(snapshot?.video?.Negative_Emotion);
    if (Number.isFinite(negEmotion) && negEmotion > 0.45) notes.push("Higher proportion of negative facial expressions");

    return notes.length ? notes : ["No strong interpretability markers detected yet."];
  }, [snapshot, faceDetectionRate]);

  const clinicalSummary = useMemo(() => {
    const conf = typeof confidence === "number" ? `${Math.round(confidence * 100)}%` : "—";
    const vol = trendPoints.length ? volatilityLabel.toLowerCase() : "volatility unavailable";
    const textTop = textEmotions[0]?.label ? `${textEmotions[0].label.toLowerCase()}` : "no dominant text emotion";
    const audioTop = audioEmotions[0]?.label ? `${audioEmotions[0].label.toLowerCase()}` : "no dominant audio state";
    const videoTop = videoEmotions[0]?.label ? `${videoEmotions[0].label.toLowerCase()}` : "no dominant facial emotion";
    const criticalCount = alertSummary.counts.critical + alertSummary.counts.high;
    const alertLine = criticalCount > 0 ? "Alerts include higher-severity items." : "Alert severity remains low to moderate.";

    return `Based on recent multimodal signals, the individual appears ${String(riskLevel).toLowerCase()} risk with ${vol}. Text patterns suggest ${textTop}, while audio indicators show ${audioTop}. Facial trends reflect ${videoTop}. Overall confidence is ${conf}. ${alertLine}`;
  }, [confidence, volatilityLabel, textEmotions, audioEmotions, videoEmotions, alertSummary.counts, riskLevel, trendPoints.length]);

  const individualScores = useMemo(() => {
    const s1 = (snapshot?.explainability as any)?.individual_scores;
    const s2 = (snapshot?.fusion as any)?.individual_scores;
    const src = s1 && typeof s1 === "object" ? s1 : s2;
    if (!src || typeof src !== "object") return [] as Array<{ label: string; value: number }>;
    const entries = Object.entries(src)
      .map(([k, v]) => ({ label: k, value: Number(v) }))
      .filter((e) => !Number.isNaN(e.value));
    entries.sort((a, b) => b.value - a.value);
    return entries;
  }, [snapshot]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card/60 p-4 shadow-soft">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-lg font-semibold">Dashboard</div>
              <div className="text-sm text-muted-foreground">Visual summary of transcript, chat, and multimodal analysis signals.</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Last update: {lastPointAt ? lastPointAt.toLocaleTimeString() : "—"}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline">Non-diagnostic</Badge>
              <Button asChild variant="outline" size="sm">
                <Link to="/live">Open Live</Link>
              </Button>
              <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
                {loading ? "Refreshing…" : "Refresh"}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <MiniStat title="Signals" value={`${modalityCount}/3`} icon={<Waves className="h-5 w-5" />} hint="text • audio • video" />
          <MiniStat title="Alerts" value={compactNumber(alertCount)} icon={<Siren className="h-5 w-5" />} hint="non-diagnostic" />
          <MiniStat title="Chat Messages" value={compactNumber(chatCount)} icon={<MessageSquareText className="h-5 w-5" />} />
          <MiniStat title="Confidence" value={formatPercent(confidence)} icon={<Activity className="h-5 w-5" />} hint="model-reported" />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gauge className="h-5 w-5 text-muted-foreground" />
              Current State
            </CardTitle>
            <CardDescription>Non-diagnostic interpretation of fused signals.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={riskBadgeVariant(riskLevel)}>{String(riskLevel)}</Badge>
              <div className="text-sm text-muted-foreground">Risk: {formatPercent(riskScore)}</div>
            </div>

            <GaugeRing value={riskScore} label="Risk score" />

            <div className="text-sm leading-6 text-foreground/90">{nonDiagnosticSummary(String(riskLevel))}</div>
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft lg:col-span-2">
          <CardHeader>
            <CardTitle>Trend</CardTitle>
            <CardDescription>Recent risk score over time (0 → 1). Updates every ~2.5s.</CardDescription>
          </CardHeader>
          <CardContent>
            {trendPoints.length >= 2 ? (
              <div className="text-primary">
                <TrendChart points={trendPoints.slice(-120)} />
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">Not enough trend points yet.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <BarList title="Modality Weights" subtitle="How much each modality contributed (if available)." entries={modalityWeights} />
        <BarList title="Individual Scores" subtitle="Per-modality scores used in fusion (if provided)." entries={individualScores} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Modality Quality Indicators</CardTitle>
            <CardDescription>Input quality signals tied to confidence interpretation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Text length</div>
              <div className="text-sm font-medium">{formatCount(textWordCount)} words</div>
            </div>
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">ASR word count</div>
              <div className="text-sm font-medium">{formatCount(asrWordCount)} words</div>
            </div>
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Audio SNR proxy</div>
              <div className={`text-sm font-medium ${audioSnrProxy.level === "critical" ? "text-destructive" : audioSnrProxy.level === "warning" ? "text-amber-600" : audioSnrProxy.level === "success" ? "text-emerald-600" : ""}`}>
                {audioSnrProxy.label}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Face-detection rate</div>
              <div className="text-sm font-medium">{faceDetectionRate === null ? "—" : formatPercent(faceDetectionRate)}</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Per-Modality Confidence</CardTitle>
            <CardDescription>Independent confidence estimates per modality.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-sm">Text confidence</div>
              <div className="text-sm font-medium">{formatPercent(textConfidence)}</div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-sm">Audio confidence</div>
              <div className="text-sm font-medium">{formatPercent(audioConfidence)}</div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-sm">Video confidence</div>
              <div className="text-sm font-medium">{formatPercent(videoConfidence)}</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Volatility Score</CardTitle>
            <CardDescription>Standard deviation over recent trend points.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-sm text-muted-foreground">Volatility</div>
            <div className="text-2xl font-semibold">{trendPoints.length ? formatPercent(volatility) : "—"}</div>
            <div className="text-xs text-muted-foreground">{volatilityLabel}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Text Emotion Distribution</CardTitle>
            <CardDescription>Top detected text emotions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {textEmotions.length ? (
              textEmotions.map((e) => (
                <div key={e.label} className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-2 text-sm">
                  <div>{e.label}</div>
                  <div className="text-muted-foreground">{formatPercent(e.value)}</div>
                </div>
              ))
            ) : (
              <div className="text-sm text-muted-foreground">—</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Audio Emotion Distribution</CardTitle>
            <CardDescription>Speech emotion class probabilities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {audioEmotions.length ? (
              audioEmotions.map((e) => (
                <div key={e.label} className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-2 text-sm">
                  <div>{e.label}</div>
                  <div className="text-muted-foreground">{formatPercent(e.value)}</div>
                </div>
              ))
            ) : (
              <div className="text-sm text-muted-foreground">—</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Video Emotion Distribution</CardTitle>
            <CardDescription>Top detected facial emotions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {videoEmotions.length ? (
              videoEmotions.map((e) => (
                <div key={e.label} className="flex items-center justify-between rounded-lg border border-border bg-secondary/10 p-2 text-sm">
                  <div>{e.label}</div>
                  <div className="text-muted-foreground">{formatPercent(e.value)}</div>
                </div>
              ))
            ) : (
              <div className="text-sm text-muted-foreground">—</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Alert Severity Summary</CardTitle>
            <CardDescription>Quick triage snapshot of alert severity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid gap-2 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-secondary/10 p-2 text-sm">Low: {alertSummary.counts.low}</div>
              <div className="rounded-lg border border-border bg-secondary/10 p-2 text-sm">Medium: {alertSummary.counts.medium}</div>
              <div className="rounded-lg border border-border bg-secondary/10 p-2 text-sm">High: {alertSummary.counts.high}</div>
              <div className="rounded-lg border border-border bg-secondary/10 p-2 text-sm">Critical: {alertSummary.counts.critical}</div>
            </div>
            <div className="text-xs text-muted-foreground">Most recent alert: {alertSummary.lastAt ? new Date(alertSummary.lastAt).toLocaleString() : "—"}</div>
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Explainability Summary</CardTitle>
            <CardDescription>Human-readable markers behind current signals.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {explainabilitySummary.map((item, idx) => (
                <li key={`${item}-${idx}`}>• {item}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/70 shadow-soft">
        <CardHeader>
          <CardTitle>Multimodal Clinical Summary</CardTitle>
          <CardDescription>Integrated narrative across text, audio, and video.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-sm leading-6 text-foreground/90">{clinicalSummary}</div>
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Transcript</CardTitle>
            <CardDescription>What the user typed/spoke (speech-to-text).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="min-h-[120px] whitespace-pre-wrap rounded-xl border border-border bg-secondary/20 p-3 text-sm leading-6">
              {snapshot?.transcript_text?.trim() ? snapshot.transcript_text : "—"}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/70 shadow-soft">
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
            <CardDescription>System-generated non-diagnostic alerts.</CardDescription>
          </CardHeader>
          <CardContent>
            {(snapshot?.alerts || []).length ? (
              <div className="space-y-2">
                {(snapshot?.alerts || []).slice(-8).reverse().map((a: any) => (
                  <div key={String(a?.id || Math.random())} className="rounded-xl border border-border bg-secondary/20 p-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium">{String(a?.title || "Alert")}</div>
                      <Badge variant="outline">{String(a?.severity || "info")}</Badge>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{String(a?.message || "")}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">—</div>
            )}
          </CardContent>
        </Card>
      </div>

      {error && <div className="text-sm text-destructive">{error}</div>}

      <div className="text-xs text-muted-foreground">
        This dashboard is a supportive research demo and does not diagnose mental health conditions.
      </div>
    </div>
  );
}
