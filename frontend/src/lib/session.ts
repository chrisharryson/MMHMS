const DEFAULT_SESSION_ID = "default";
const KEY = "mmhms.sessionId";

export function getSessionId(): string {
  return localStorage.getItem(KEY) || DEFAULT_SESSION_ID;
}

export function setSessionId(sessionId: string) {
  localStorage.setItem(KEY, sessionId || DEFAULT_SESSION_ID);
}

export function resetSessionId() {
  localStorage.setItem(KEY, DEFAULT_SESSION_ID);
}
