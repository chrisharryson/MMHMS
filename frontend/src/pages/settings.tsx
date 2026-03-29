import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getApiBase, getLlmStatus, setApiBase } from "@/lib/api";

export function SettingsPage() {
  const [apiBase, setApiBaseState] = useState(getApiBase());
  const [status, setStatus] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refreshStatus() {
    setError(null);
    try {
      setBusy(true);
      const s = await getLlmStatus();
      setStatus(s);
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "settings_failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void refreshStatus();
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <div className="text-lg font-semibold">Settings</div>
        <div className="text-sm text-muted-foreground">Backend connection, local AI status, and privacy controls.</div>
      </div>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Backend API</CardTitle>
          <CardDescription>Set where the frontend calls the backend (default: 127.0.0.1:8000).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Input value={apiBase} onChange={(e) => setApiBaseState(e.target.value)} placeholder="http://127.0.0.1:8000" />
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setApiBase(apiBase.trim());
                void refreshStatus();
              }}
            >
              Save
            </Button>
            <Button
              variant="outline"
              onClick={() => void refreshStatus()}
              disabled={busy}
            >
              {busy ? "Testing…" : "Test Connection"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const d = "http://127.0.0.1:8000";
                setApiBase(d);
                setApiBaseState(d);
                void refreshStatus();
              }}
            >
              Reset Default
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>AI (LLM)</CardTitle>
          <CardDescription>
            This project uses a backend LLM provider (default: local Ollama). The browser never stores any API keys.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {error && <div className="text-sm text-destructive">{error}</div>}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <div>
              Status:{" "}
              {status
                ? status.configured
                  ? `Configured (${status.provider}) • ${status.model}`
                  : `Not configured (${status.provider}) • ${status.model}`
                : "—"}
            </div>
            {status ? (
              <Badge variant={status.configured ? "success" : "outline"}>
                {status.configured ? "Ready" : "Needs setup"}
              </Badge>
            ) : null}
          </div>
          {status && !status.configured && status.provider === "ollama" && (
            <div className="text-xs text-muted-foreground">
              Install Ollama, then run: <span className="font-mono">ollama pull llama3.1:8b</span>. Make sure Ollama is running on{" "}
              <span className="font-mono">http://127.0.0.1:11434</span>.
            </div>
          )}
          <Button variant="outline" onClick={() => void refreshStatus()} disabled={busy}>
            {busy ? "Refreshing…" : "Refresh"}
          </Button>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Safety</CardTitle>
          <CardDescription>Non-diagnostic and not for emergencies.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          If you are in immediate danger or considering self-harm, contact local emergency services or a crisis hotline immediately.
        </CardContent>
      </Card>
    </div>
  );
}
