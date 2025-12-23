import AsyncStorage from "@react-native-async-storage/async-storage";

// Storage keys
const KEYS = {
  SETTINGS: "voice_keyboard_settings",
  HISTORY: "voice_keyboard_history",
};

// Types
export interface Settings {
  apiKey: string;
  model: "whisper-1" | "gpt-4o-transcribe" | "gpt-4o-mini-transcribe";
  audioQuality: "low" | "medium" | "high";
  autoImprove: boolean;
  improvePrompt: string;
  autoCopy: boolean;
  offlineMode: boolean;
}

export interface TranscriptionRecord {
  id: string;
  text: string;
  improvedText?: string;
  audioUri?: string;
  duration: number;
  model: string;
  language?: string;
  createdAt: number;
  isOffline: boolean;
}

// Default settings
export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "whisper-1",
  audioQuality: "medium",
  autoImprove: false,
  improvePrompt:
    "Please improve the following transcribed text for clarity, grammar, and punctuation while preserving the original meaning:",
  autoCopy: true,
  offlineMode: false,
};

// Settings functions
export async function getSettings(): Promise<Settings> {
  try {
    const data = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (data) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
    }
    return DEFAULT_SETTINGS;
  } catch (error) {
    console.error("Error loading settings:", error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  try {
    const current = await getSettings();
    const updated = { ...current, ...settings };
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(updated));
  } catch (error) {
    console.error("Error saving settings:", error);
    throw error;
  }
}

// History functions
export async function getHistory(): Promise<TranscriptionRecord[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.HISTORY);
    if (data) {
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error("Error loading history:", error);
    return [];
  }
}

export async function addToHistory(
  record: Omit<TranscriptionRecord, "id" | "createdAt">
): Promise<TranscriptionRecord> {
  try {
    const history = await getHistory();
    const newRecord: TranscriptionRecord = {
      ...record,
      id: generateId(),
      createdAt: Date.now(),
    };
    const updated = [newRecord, ...history];
    await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(updated));
    return newRecord;
  } catch (error) {
    console.error("Error adding to history:", error);
    throw error;
  }
}

export async function updateHistoryRecord(
  id: string,
  updates: Partial<TranscriptionRecord>
): Promise<void> {
  try {
    const history = await getHistory();
    const index = history.findIndex((r) => r.id === id);
    if (index !== -1) {
      history[index] = { ...history[index], ...updates };
      await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
    }
  } catch (error) {
    console.error("Error updating history record:", error);
    throw error;
  }
}

export async function deleteHistoryRecord(id: string): Promise<void> {
  try {
    const history = await getHistory();
    const updated = history.filter((r) => r.id !== id);
    await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(updated));
  } catch (error) {
    console.error("Error deleting history record:", error);
    throw error;
  }
}

export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
  } catch (error) {
    console.error("Error clearing history:", error);
    throw error;
  }
}

export async function searchHistory(query: string): Promise<TranscriptionRecord[]> {
  const history = await getHistory();
  const lowerQuery = query.toLowerCase();
  return history.filter(
    (r) =>
      r.text.toLowerCase().includes(lowerQuery) ||
      (r.improvedText && r.improvedText.toLowerCase().includes(lowerQuery))
  );
}

// Utility
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
