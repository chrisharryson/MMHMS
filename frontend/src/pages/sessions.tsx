import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createSession, deleteSession, listSessions, resetSession, type SessionSummary } from "@/lib/api";
import { getSessionId, resetSessionId, setSessionId as setStoredSessionId } from "@/lib/session";
import { getJournalEntries } from "@/lib/journal";
import { Angry, Frown, HelpCircle, Meh, Moon, Smile, SmilePlus } from "lucide-react";

export function SessionsPage() {
  const [sessionId, setCurrentSessionId] = useState<string>(() => getSessionId());
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [query, setQuery] = useState("");
  const [journalEntries, setJournalEntries] = useState(() => getJournalEntries());

  useEffect(() => {
    setCurrentSessionId(getSessionId());
  }, []);

  async function refresh() {
    setError(null);
    setBusy(true);
    try {
      const s = await listSessions();
      setSessions(s);
      setCurrentSessionId(getSessionId());
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "sessions_list_failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    setJournalEntries(getJournalEntries());
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.session_id.toLowerCase().includes(q));
  }, [sessions, query]);

  async function onCreate() {
    setError(null);
    setBusy(true);
    try {
      const created = await createSession();
      setSessions((prev) => [created, ...prev]);
      setStoredSessionId(created.session_id);
      setCurrentSessionId(created.session_id);
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "session_create_failed");
    } finally {
      setBusy(false);
    }
  }

  async function onResetCurrent() {
    setError(null);
    setBusy(true);
    try {
      const sid = getSessionId();
      await resetSession(sid);
      await refresh();
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "session_reset_failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(sid: string) {
    setError(null);
    setBusy(true);
    try {
      await deleteSession(sid);
      setSessions((prev) => prev.filter((s) => s.session_id !== sid));
    } catch (e: any) {
      setError(typeof e?.message === "string" ? e.message : "session_delete_failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="text-lg font-semibold">Your History</div>
        <div className="text-sm text-muted-foreground">View your monitoring sessions and journal entries.</div>
      </div>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Journal Entries</CardTitle>
          <CardDescription>Notes you’ve logged about your day (optional).</CardDescription>
        </CardHeader>
        <CardContent>
          {journalEntries.length === 0 ? (
            <div className="rounded-lg border border-border bg-secondary/10 p-4 text-sm text-muted-foreground">
              No journal entries yet.
            </div>
          ) : (
            <div className="space-y-2">
              {journalEntries.map((e) => {
                const moodMeta: Record<string, { label: string; icon: ComponentType<{ className?: string }>; color: string }> = {
                  "very-sad": { label: "Very sad", icon: Frown, color: "text-rose-600" },
                  sad: { label: "Sad", icon: Frown, color: "text-orange-600" },
                  neutral: { label: "Neutral", icon: Meh, color: "text-slate-600" },
                  happy: { label: "Happy", icon: Smile, color: "text-emerald-600" },
                  "very-happy": { label: "Very happy", icon: SmilePlus, color: "text-green-600" },
                  angry: { label: "Angry", icon: Angry, color: "text-red-600" },
                  confused: { label: "Confused", icon: HelpCircle, color: "text-violet-600" },
                  tired: { label: "Tired", icon: Moon, color: "text-indigo-600" },
                };
                const mood = e.mood ? moodMeta[e.mood] : null;
                const MoodIcon = mood?.icon;
                return (
                  <div key={e.id} className="rounded-lg border border-border bg-secondary/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-muted-foreground">{e.date}</div>
                      {mood ? (
                        <div className="flex items-center gap-2 rounded-full border border-border bg-background/60 px-2 py-1 text-xs">
                          {MoodIcon ? <MoodIcon className={`h-3.5 w-3.5 ${mood.color}`} /> : null}
                          <span>{mood.label}</span>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">Mood: —</div>
                      )}
                    </div>
                    {e.note.trim().length ? (
                      <div className="mt-2 text-sm">{e.note}</div>
                    ) : (
                      <div className="mt-2 text-sm text-muted-foreground">No note added.</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>Monitoring Sessions</CardTitle>
          <CardDescription>Active session identity used for analysis and coaching.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm">
              Session ID: <span className="font-mono">{sessionId}</span>
            </div>
            <Badge variant="outline">Active</Badge>
          </div>
          {error && <div className="text-sm text-destructive">{error}</div>}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void refresh()} disabled={busy}>Refresh List</Button>
            <Button onClick={() => void onCreate()} disabled={busy}>New Session</Button>
            <Button
              variant="outline"
              onClick={() => {
                resetSessionId();
                setCurrentSessionId(getSessionId());
              }}
              disabled={busy}
            >
              Reset to Default
            </Button>
            <Button variant="outline" onClick={() => void onResetCurrent()} disabled={busy}>
              Clear Current Session Data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/60">
        <CardHeader>
          <CardTitle>All Sessions</CardTitle>
          <CardDescription>Switch, reset, or delete sessions (default cannot be deleted).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm text-muted-foreground">{sessions.length} session(s)</div>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by session id…"
              className="max-w-xs"
            />
          </div>

          <div className="space-y-2">
            {filtered.length === 0 ? (
              <div className="rounded-lg border border-border bg-secondary/10 p-4 text-sm text-muted-foreground">
                No sessions match your search.
              </div>
            ) : (
              filtered.map((s) => {
                const isCurrent = s.session_id === sessionId;
                return (
                  <div key={s.session_id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/10 p-3">
                    <div className="min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-mono text-sm">{s.session_id}</div>
                        {isCurrent ? <Badge variant="success">Current</Badge> : null}
                      </div>
                      <div className="text-xs text-muted-foreground">created {new Date(s.created_at).toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">updated {new Date(s.updated_at).toLocaleString()}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant={isCurrent ? "secondary" : "outline"}
                        onClick={() => {
                          setStoredSessionId(s.session_id);
                          setCurrentSessionId(s.session_id);
                        }}
                        disabled={busy || isCurrent}
                      >
                        Use
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => void onDelete(s.session_id)}
                        disabled={busy || s.session_id === "default"}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
