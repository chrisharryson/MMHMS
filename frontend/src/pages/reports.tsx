import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { exportReport } from "@/lib/api";
import { getSessionId } from "@/lib/session";

export function ReportsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [targetSessionId, setTargetSessionId] = useState("");
  const [showRaw, setShowRaw] = useState(false);

  async function load(sessionId?: string) {
    setError(null);
    try {
      setBusy(true);
      const report = await exportReport(sessionId);
      setData(report);
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "report_export_failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const summary = useMemo(() => {
    const sessions = Array.isArray(data?.sessions) ? data.sessions.length : data?.session_id ? 1 : 0;
    const alerts = Array.isArray(data?.alerts) ? data.alerts.length : 0;
    const hasTranscript = typeof data?.transcript_text === "string" && data.transcript_text.trim().length > 0;
    return { sessions, alerts, hasTranscript };
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <div className="text-lg font-semibold">Reports</div>
        <div className="text-sm text-muted-foreground">Export and review session summaries (sanitized, non-diagnostic).</div>
      </div>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Export Target</CardTitle>
          <CardDescription>Export the current session or a specific session by ID.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={targetSessionId}
            onChange={(e) => setTargetSessionId(e.target.value)}
            placeholder={`Leave empty for current (${getSessionId()})`}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => void load(targetSessionId.trim() || undefined)}
              disabled={busy}
            >
              {busy ? "Exporting…" : "Export"}
            </Button>
            <Button variant="outline" onClick={() => void load()} disabled={busy}>
              Export Current
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Current Session Export (JSON)</CardTitle>
          <CardDescription>Use this for demo/research sharing. No raw audio/video is included.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {error && <div className="text-sm text-destructive">{error}</div>}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void load()} disabled={busy}>
              {busy ? "Refreshing…" : "Refresh"}
            </Button>
            <Button
              onClick={() => {
                const blob = new Blob([JSON.stringify(data ?? {}, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "mmhms-session-export.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={!data || busy}
            >
              Download
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                try {
                  void navigator.clipboard.writeText(JSON.stringify(data ?? {}, null, 2));
                } catch {
                  // ignore
                }
              }}
              disabled={!data || busy}
            >
              Copy JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowRaw((v) => !v)}
              disabled={!data}
            >
              {showRaw ? "Hide JSON" : "Show JSON"}
            </Button>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Sessions</div>
              <div className="mt-1 text-base font-semibold">{summary.sessions}</div>
            </div>
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Alerts</div>
              <div className="mt-1 text-base font-semibold">{summary.alerts}</div>
            </div>
            <div className="rounded-lg border border-border bg-secondary/10 p-3">
              <div className="text-xs text-muted-foreground">Transcript</div>
              <div className="mt-1 text-base font-semibold">{summary.hasTranscript ? "Present" : "—"}</div>
            </div>
          </div>

          {showRaw ? (
            <pre className="max-h-[520px] overflow-auto rounded-lg border border-border bg-secondary/10 p-3 text-xs leading-5">
              {JSON.stringify(data, null, 2)}
            </pre>
          ) : (
            <div className="rounded-lg border border-border bg-secondary/10 p-3 text-sm text-muted-foreground">
              Raw JSON is hidden for a cleaner view. Click “Show JSON” to inspect the full export.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
