import { useEffect, useState, useCallback } from "react";
import {
  Settings,
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
} from "@/lib/storage";

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const loaded = await getSettings();
      setSettings(loaded);
    } catch (error) {
      console.error("Error loading settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = useCallback(async (updates: Partial<Settings>) => {
    try {
      await saveSettings(updates);
      setSettings((prev) => ({ ...prev, ...updates }));
    } catch (error) {
      console.error("Error updating settings:", error);
      throw error;
    }
  }, []);

  const hasApiKey = Boolean(settings.apiKey);

  return {
    settings,
    loading,
    updateSettings,
    hasApiKey,
    reload: loadSettings,
  };
}
