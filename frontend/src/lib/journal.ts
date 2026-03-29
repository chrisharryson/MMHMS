export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  mood: string | null;
  note: string;
  createdAt: number;
};

const STORAGE_KEY = "mmhms.journalEntries";

function safeParse(raw: string | null): JournalEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as JournalEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e.date === "string" && typeof e.note === "string");
  } catch {
    return [];
  }
}

export function getJournalEntries(): JournalEntry[] {
  return safeParse(localStorage.getItem(STORAGE_KEY)).sort((a, b) => b.createdAt - a.createdAt);
}

export function addJournalEntry(entry: Omit<JournalEntry, "id" | "createdAt">): JournalEntry {
  const entries = getJournalEntries();
  const created: JournalEntry = {
    ...entry,
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    createdAt: Date.now(),
  };
  const next = [created, ...entries];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return created;
}
