import { useEffect, useState } from "react";
import { chat, getGeminiStatus, getSnapshot, setGeminiKey } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

type Msg = { role: "user" | "assistant"; text: string };

export function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState<{ configured: boolean; source: string; model: string } | null>(null);
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const snap = await getSnapshot();
        const history = (snap.chat_history || []) as any[];
        if (history.length > 0) {
          setMessages(
            history
              .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
              .map((m) => ({ role: m.role, text: m.text }))
          );
        } else {
          setMessages([
            {
              role: "assistant",
              text:
                "I can explain what the latest analysis might indicate in general terms and suggest supportive next steps. I’m not a doctor and I can’t diagnose. If you’re in immediate danger, contact local emergency services now.",
            },
          ]);
        }
      } catch {
        setMessages([
          {
            role: "assistant",
            text:
              "I can explain what the latest analysis might indicate in general terms and suggest supportive next steps. I’m not a doctor and I can’t diagnose. If you’re in immediate danger, contact local emergency services now.",
          },
        ]);
      }
    })();

    (async () => {
      try {
        const s = await getGeminiStatus();
        setStatus(s);
      } catch {
        // ignore
      }
    })();
  }, []);

  async function send() {
    const text = input.trim();
    if (!text) return;

    setError(null);
    setBusy(true);
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);

    try {
      const r = await chat(text);
      setMessages((m) => [...m, { role: "assistant", text: r.reply }]);
    } catch (e: any) {
      setError("Assistant unavailable. Add a Gemini API key and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function saveKey() {
    const key = apiKey.trim();
    if (!key) return;
    setError(null);
    setBusy(true);
    try {
      const s = await setGeminiKey(key);
      setStatus(s);
      setApiKey("");
    } catch {
      setError("Gemini key rejected by backend.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">AI Health Assistant</div>
          <div className="text-sm text-muted-foreground">Doctor-like communication style, but non-diagnostic and safety-first.</div>
        </div>
        <Badge variant="outline">Backend-only Gemini</Badge>
      </div>

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>Safety Notice</CardTitle>
          <CardDescription>
            If you are in immediate danger or considering self-harm, contact local emergency services or a crisis hotline.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>Gemini Key</CardTitle>
          <CardDescription>Stored on the backend only. The browser never calls Gemini directly.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="text-xs text-muted-foreground">Status: {status ? (status.configured ? `Configured (${status.source})` : "Not configured") : "—"}</div>
          <div className="grid gap-2 md:grid-cols-[1fr_auto]">
            <Input value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste Gemini API key…" />
            <Button onClick={saveKey} disabled={busy || apiKey.trim().length === 0}>Save</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle>Conversation</CardTitle>
          <CardDescription>Messages are sent to the backend; no Gemini calls occur in the browser.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="max-h-[420px] space-y-2 overflow-auto rounded-lg border border-border bg-secondary/20 p-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-auto w-[92%] rounded-lg bg-primary/15 p-3 text-sm"
                    : "mr-auto w-[92%] rounded-lg bg-secondary/40 p-3 text-sm"
                }
              >
                <div className="mb-1 text-xs text-muted-foreground">{m.role === "user" ? "You" : "Assistant"}</div>
                <div className="whitespace-pre-wrap leading-6">{m.text}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-2">
            <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="What’s on your mind right now?" />
            <div className="flex gap-2">
              <Button onClick={send} disabled={busy || input.trim().length === 0}>
                {busy ? "Thinking…" : "Send"}
              </Button>
              <Button variant="outline" onClick={() => setInput("")}>Clear</Button>
            </div>
            {error && <div className="text-sm text-destructive">{error}</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
