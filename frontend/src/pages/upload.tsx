import { useMemo, useState } from "react";
import { uploadVideoForAnalysis, type LiveSnapshot } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

function formatPercent(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${Math.round(v * 100)}%`;
}

function topEmotions(src: Record<string, any>, keys: string[], topN = 3) {
  const entries = keys
    .map((k) => ({ label: k, value: Number(src?.[k]) }))
    .filter((e) => !Number.isNaN(e.value) && e.value > 0);
  entries.sort((a, b) => b.value - a.value);
  return entries.slice(0, topN);
}

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(() => {
    try {
      const raw = sessionStorage.getItem("mmhms.upload.lastSnapshot");
      return raw ? (JSON.parse(raw) as LiveSnapshot) : null;
    } catch {
      return null;
    }
  });

  async function analyzeUpload() {
    if (!file) return;
    setError(null);
    setBusy(true);
    setPhase("Uploading and analyzing…");
    try {
      const snap = await uploadVideoForAnalysis(file);
      setSnapshot(snap);
      try {
        sessionStorage.setItem("mmhms.upload.lastSnapshot", JSON.stringify(snap));
      } catch {
        // ignore
      }
      setPhase("Analysis complete");
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "upload_video_failed");
      setPhase(null);
    } finally {
      setBusy(false);
      window.setTimeout(() => setPhase(null), 1500);
    }
  }

  const riskScore = snapshot?.derived?.risk_score ?? null;
  const riskLevel = (snapshot?.derived?.risk_level || "UNKNOWN").toString();
  const confidence = snapshot?.derived?.confidence ?? null;

  const modalityWeights = useMemo(() => {
    const w = (snapshot?.explainability as any)?.modality_weights;
    if (!w || typeof w !== "object") return [] as Array<{ label: string; value: number }>;
    const entries = Object.entries(w)
      .map(([k, v]) => ({ label: k, value: Number(v) }))
      .filter((e) => !Number.isNaN(e.value));
    entries.sort((a, b) => b.value - a.value);
    return entries;
  }, [snapshot]);

  const individualScores = useMemo(() => {
    const src = (snapshot?.explainability as any)?.individual_scores || (snapshot?.fusion as any)?.individual_scores;
    if (!src || typeof src !== "object") return [] as Array<{ label: string; value: number }>;
    const entries = Object.entries(src)
      .map(([k, v]) => ({ label: k, value: Number(v) }))
      .filter((e) => !Number.isNaN(e.value));
    entries.sort((a, b) => b.value - a.value);
    return entries;
  }, [snapshot]);

  const textEmotions = useMemo(() => topEmotions(snapshot?.text || {}, ["Sadness", "Fear", "Anger", "Joy", "Neutral", "Disgust", "Surprise"], 3), [snapshot]);
  const audioEmotions = useMemo(() => topEmotions(snapshot?.audio || {}, ["Calm", "Stressed", "Anxious"], 3), [snapshot]);
  const videoEmotions = useMemo(() => topEmotions(snapshot?.video || {}, ["Happy", "Sad", "Angry", "Fear", "Surprise", "Disgust", "Neutral"], 3), [snapshot]);

  return (
    <div className="space-y-4">
      <div>
        <div className="text-lg font-semibold">Upload Analysis</div>
        <div className="text-sm text-muted-foreground">
          Upload a recorded video for one-time multimodal analysis. Results are shown here only and are not stored.
        </div>
      </div>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Upload Video</CardTitle>
          <CardDescription>Supported: common video formats (mp4/webm). Audio is extracted automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            type="file"
            accept="video/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-secondary/40 file:px-3 file:py-1 file:text-sm"
          />
          {file ? <div className="text-xs text-muted-foreground">Selected: {file.name}</div> : null}
          {phase ? (
            <div className="rounded-lg border border-border bg-secondary/10 p-2 text-xs text-muted-foreground">
              {phase}
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary/30">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-primary/70" />
              </div>
            </div>
          ) : null}
          {error && <div className="text-sm text-destructive">{error}</div>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={analyzeUpload} disabled={!file || busy}>
              {busy ? "Analyzing…" : "Analyze Video"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setFile(null);
                setError(null);
                setSnapshot(null);
                try {
                  sessionStorage.removeItem("mmhms.upload.lastSnapshot");
                } catch {
                  // ignore
                }
              }}
              disabled={busy}
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {snapshot ? (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <Card className="bg-card/70 shadow-soft">
              <CardHeader>
                <CardTitle>Summary</CardTitle>
                <CardDescription>Non-diagnostic snapshot from the upload.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{riskLevel}</Badge>
                  <div className="text-sm text-muted-foreground">Risk: {formatPercent(riskScore)}</div>
                </div>
                <div className="text-sm text-muted-foreground">Confidence: {formatPercent(confidence)}</div>
              </CardContent>
            </Card>

            <Card className="bg-card/70 shadow-soft">
              <CardHeader>
                <CardTitle>Modality Weights</CardTitle>
                <CardDescription>Contribution of each modality.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {modalityWeights.length ? (
                  modalityWeights.map((e) => (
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
                <CardTitle>Individual Scores</CardTitle>
                <CardDescription>Per-modality risk scores.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {individualScores.length ? (
                  individualScores.map((e) => (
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

          <div className="grid gap-3 lg:grid-cols-3">
            <Card className="bg-card/70 shadow-soft">
              <CardHeader>
                <CardTitle>Text Emotions</CardTitle>
                <CardDescription>Top detected emotions from transcript.</CardDescription>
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
                <CardTitle>Audio Emotions</CardTitle>
                <CardDescription>Speech emotion probabilities.</CardDescription>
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
                <CardTitle>Video Emotions</CardTitle>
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

          <Card className="bg-card/70 shadow-soft">
            <CardHeader>
              <CardTitle>Transcript (STT)</CardTitle>
              <CardDescription>Speech-to-text extracted from the uploaded video.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea value={snapshot.transcript_text || ""} readOnly placeholder="No transcript available." />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
