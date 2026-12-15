/** Local persistence. localStorage for now; step 6 may move this to a settings file. */
const MODEL_KEY = "gp100companion.model";

export function loadModelId(): string | null {
  try {
    return localStorage.getItem(MODEL_KEY);
  } catch {
    return null;
  }
}

export function saveModelId(id: string | null): void {
  try {
    if (id) localStorage.setItem(MODEL_KEY, id);
    else localStorage.removeItem(MODEL_KEY);
  } catch {
    /* storage unavailable: choice just isn't remembered */
  }
}
