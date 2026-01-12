import { useEffect, useRef, useState } from "react";
import { LiveCapture } from "@/components/live-capture";
import { analyzeText, chat, getSnapshot, type LiveSnapshot } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export function HomePage() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [coachReply, setCoachReply] = useState<string>("");
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  const analyzeTimer = useRef<number | null>(null);
  const lastCoachAt = useRef<number>(0);

  useEffect(() => {
    (async () => {
      try {
        const s = await getSnapshot();
        setSnapshot(s);
        if (typeof (s as any)?.transcript_text === "string" && (s as any).transcript_text.length > 0) {
          setText((s as any).transcript_text);
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (busy) return;
    if (analyzeTimer.current) window.clearTimeout(analyzeTimer.current);
    analyzeTimer.current = window.setTimeout(() => {
      void submitText(trimmed);
    }, 1400);
    return () => {
      if (analyzeTimer.current) window.clearTimeout(analyzeTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  async function submitText(t: string) {
    const trimmed = t.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const next = await analyzeText(trimmed);
      setSnapshot(next);

      // Throttled auto-suggestion after analysis updates.
      void maybeAutoCoach(next);
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "text_failed");
    } finally {
      setBusy(false);
    }
  }

  function shouldAutoCoach(s: LiveSnapshot | null) {
    if (!s) return false;
    const hasDerived = s.derived?.risk_score !== null && s.derived?.risk_score !== undefined;
    const hasAlerts = (s.alerts || []).length > 0;
    const hasAnySignal = hasDerived || hasAlerts;
    if (!hasAnySignal) return false;
    const now = Date.now();
    if (now - lastCoachAt.current < 60_000) return false;
    return true;
  }

  async function maybeAutoCoach(s: LiveSnapshot | null) {
    if (!shouldAutoCoach(s)) return;
    await requestCoach("auto");
  }

  async function requestCoach(mode: "auto" | "manual") {
    if (coachBusy) return;
    lastCoachAt.current = Date.now();
    setCoachBusy(true);
    setCoachError(null);
    try {
      const msg =
        "Please act as a supportive wellbeing coach (not a doctor/therapist). " +
        "Using only the latest aggregated analysis signals, give: " +
        "(1) one short non-diagnostic reflection, " +
        "(2) 3 practical habits/exercises I can try today, " +
        "(3) when to seek professional help urgently (brief), " +
        "(4) a one-line disclaimer. " +
        "Keep it concise and do not prescribe medications.";
      const r = await chat(msg);
      setCoachReply(r.reply || "");
    } catch (e: any) {
      const m = typeof e?.message === "string" ? e.message : "chat_failed";
      if (m === "gemini_not_configured") {
        setCoachError("Gemini is not configured yet. Go to the Assistant page to add an API key.");
      } else {
        setCoachError(m);
      }
      if (mode === "manual") setCoachReply("");
    } finally {
      setCoachBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">Home</div>
          <div className="text-sm text-muted-foreground">Live webcam + mic + text, with analysis on the same page.</div>
        </div>
        <Badge variant="outline">Non-diagnostic</Badge>
      </div>

      <LiveCapture
        onTranscript={(t) => {
          // Append spoken words into the text box (required) and analyze on debounce.
          setText((prev) => {
            const next = `${prev} ${t}`.replace(/\s+/g, " ").trim();
            return next;
          });
        }}
        onSnapshot={(s) => setSnapshot(s)}
      />

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>Text</CardTitle>
          <CardDescription>Type anything; it will be analyzed and fused with audio/video (if available).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type here…" />
          <div className="flex gap-2">
            <Button onClick={() => submitText(text)} disabled={busy || text.trim().length === 0}>
              {busy ? "Analyzing…" : "Analyze Text"}
            </Button>
            <Button variant="outline" onClick={() => setText("")}>Clear</Button>
          </div>
          {error && <div className="text-sm text-destructive">{error}</div>}
        </CardContent>
      </Card>

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>Analysis</CardTitle>
          <CardDescription>Latest model outputs (text/audio/video) and fusion result.</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="max-h-[420px] overflow-auto rounded-lg border border-border bg-secondary/20 p-3 text-xs leading-5">
            {JSON.stringify(snapshot, null, 2)}
          </pre>
        </CardContent>
      </Card>

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>AI Support Coach</CardTitle>
          <CardDescription>
            Supportive suggestions based on the latest aggregated signals (non-diagnostic).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => requestCoach("manual")} disabled={coachBusy}>
              {coachBusy ? "Thinking…" : "Get Suggestions"}
            </Button>
            <div className="text-xs text-muted-foreground">
              Auto-updates after analysis (max once/min).
            </div>
          </div>

          {coachError && <div className="text-sm text-destructive">{coachError}</div>}

          <div className="min-h-[120px] whitespace-pre-wrap rounded-lg border border-border bg-secondary/20 p-3 text-sm leading-6">
            {coachReply?.trim() ? coachReply : "—"}
          </div>

          <div className="text-xs text-muted-foreground">
            This is for support/education only and not medical advice or diagnosis.
          </div>
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground">
        This is a research demo and supportive tool only. It does not provide medical diagnosis.
      </div>
    </div>
  );
}
