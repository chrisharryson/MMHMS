import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getUsername } from "@/lib/user";
import { addJournalEntry } from "@/lib/journal";
import { Frown, Meh, Smile, SmilePlus, Angry, HelpCircle, Moon, CalendarDays } from "lucide-react";

export function WelcomePage() {
  const navigate = useNavigate();
  const [mood, setMood] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [journalDate, setJournalDate] = useState(() => formatLocalDate(new Date()));
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  })();

  const prompt = (() => {
    const prompts = [
      "How are you feeling today?",
      "How is your mood right now?",
      "How are you today?",
      "How are you feeling lately?",
      "How is your energy today?",
    ];
    const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    return prompts[day % prompts.length];
  })();

  const monthLabel = calendarMonth.toLocaleString(undefined, { month: "long", year: "numeric" });
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    const daysInMonth = end.getDate();
    const offset = start.getDay();
    const days: Array<{ date: Date | null; label: string }> = [];
    for (let i = 0; i < offset; i++) days.push({ date: null, label: "" });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      days.push({ date, label: String(d) });
    }
    return days;
  }, [calendarMonth]);

  function formatLocalDate(d: Date) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function handleSaveJournal() {
    setSaveError(null);
    if (!mood && note.trim().length === 0) {
      setSaveError("Select a mood or add a short note.");
      return;
    }
    addJournalEntry({
      date: journalDate,
      mood,
      note: note.trim(),
    });
    setNote("");
    setMood(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">Ready to Start</div>
          <Button onClick={() => navigate("/live")}>Start Session</Button>
        </div>
      </div>

      <Card className="bg-card/70">
        <CardContent className="py-10">
          <div className="text-center space-y-2">
            <div className="text-2xl font-semibold">{greeting} {getUsername() || "there"}</div>
            <div className="text-sm text-muted-foreground italic">How are you doing right now?</div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-[2fr_1fr]">
            <div className="rounded-xl border border-border bg-secondary/10 p-4">
              <div className="text-base font-semibold">{prompt}</div>
              <div className="text-xs text-muted-foreground italic">Select the icon that best represents your mood.</div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                {[
                  { key: "very-sad", label: "Very sad", icon: Frown, color: "text-rose-600" },
                  { key: "sad", label: "Sad", icon: Frown, color: "text-orange-600" },
                  { key: "neutral", label: "Neutral", icon: Meh, color: "text-slate-600" },
                  { key: "happy", label: "Happy", icon: Smile, color: "text-emerald-600" },
                  { key: "very-happy", label: "Very happy", icon: SmilePlus, color: "text-green-600" },
                  { key: "angry", label: "Angry", icon: Angry, color: "text-red-600" },
                  { key: "confused", label: "Confused", icon: HelpCircle, color: "text-violet-600" },
                  { key: "tired", label: "Tired", icon: Moon, color: "text-indigo-600" },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMood(m.key)}
                    className={
                      mood === m.key
                        ? "rounded-xl border border-primary/40 bg-primary/20 px-2 py-3 text-xs"
                        : "rounded-xl border border-border bg-background/60 px-2 py-3 text-xs text-muted-foreground hover:bg-secondary/30"
                    }
                  >
                    <m.icon className={`mx-auto h-4 w-4 ${m.color}`} />
                    <div className="mt-1 truncate">{m.label}</div>
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a short note for your diary (optional)"
                />
              </div>

              {saveError && <div className="mt-2 text-xs text-destructive">{saveError}</div>}

              <div className="mt-3 flex justify-end">
                <Button variant="outline" onClick={handleSaveJournal}>Save Log</Button>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-secondary/10 p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                Select Date
              </div>
              <div className="mt-3 rounded-lg border border-border bg-background/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                  >
                    Prev
                  </Button>
                  <div className="font-medium">{monthLabel}</div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                  >
                    Next
                  </Button>
                </div>

                <div className="mt-2 grid grid-cols-7 gap-1 text-[10px] text-muted-foreground">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d) => (
                    <div key={d} className="text-center">{d}</div>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1 text-xs">
                  {calendarDays.map((d, idx) => {
                    const isSelected = d.date && formatLocalDate(d.date) === journalDate;
                    return (
                      <button
                        key={`${d.label}-${idx}`}
                        type="button"
                        disabled={!d.date}
                        onClick={() => {
                          if (!d.date) return;
                          setJournalDate(formatLocalDate(d.date));
                        }}
                        className={
                          !d.date
                            ? "h-7 rounded-md"
                            : isSelected
                            ? "h-7 rounded-md bg-primary text-primary-foreground"
                            : "h-7 rounded-md hover:bg-secondary/40"
                        }
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                Selected: {journalDate}
              </div>
            </div>
          </div>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Start a session to begin monitoring your wellbeing with multimodal analysis.
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate("/live")}>Live Capture</Button>
            <Button variant="outline" onClick={() => navigate("/upload")}>Upload Video</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
