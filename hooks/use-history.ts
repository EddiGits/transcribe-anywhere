import { useEffect, useState, useCallback } from "react";
import {
  TranscriptionRecord,
  getHistory,
  addToHistory,
  updateHistoryRecord,
  deleteHistoryRecord,
  clearHistory,
  searchHistory,
} from "@/lib/storage";

export function useHistory() {
  const [history, setHistory] = useState<TranscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const loaded = await getHistory();
      setHistory(loaded);
    } catch (error) {
      console.error("Error loading history:", error);
    } finally {
      setLoading(false);
    }
  };

  const addRecord = useCallback(
    async (record: Omit<TranscriptionRecord, "id" | "createdAt">) => {
      try {
        const newRecord = await addToHistory(record);
        setHistory((prev) => [newRecord, ...prev]);
        return newRecord;
      } catch (error) {
        console.error("Error adding record:", error);
        throw error;
      }
    },
    []
  );

  const updateRecord = useCallback(
    async (id: string, updates: Partial<TranscriptionRecord>) => {
      try {
        await updateHistoryRecord(id, updates);
        setHistory((prev) =>
          prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
        );
      } catch (error) {
        console.error("Error updating record:", error);
        throw error;
      }
    },
    []
  );

  const deleteRecord = useCallback(async (id: string) => {
    try {
      await deleteHistoryRecord(id);
      setHistory((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      console.error("Error deleting record:", error);
      throw error;
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      await clearHistory();
      setHistory([]);
    } catch (error) {
      console.error("Error clearing history:", error);
      throw error;
    }
  }, []);

  const search = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      await loadHistory();
      return;
    }
    try {
      const results = await searchHistory(query);
      setHistory(results);
    } catch (error) {
      console.error("Error searching history:", error);
    }
  }, []);

  // Get recent transcriptions (last 5)
  const recentHistory = history.slice(0, 5);

  return {
    history,
    recentHistory,
    loading,
    searchQuery,
    addRecord,
    updateRecord,
    deleteRecord,
    clearAll,
    search,
    reload: loadHistory,
  };
}

// Format timestamp for display
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}
