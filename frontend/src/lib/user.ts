const KEY = "mmhms.username";

export function getUsername(): string {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function setUsername(name: string) {
  try {
    localStorage.setItem(KEY, name.trim());
  } catch {
    // ignore
  }
}

export function clearUsername() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
