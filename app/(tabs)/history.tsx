import { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  Alert,
  Share,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";

import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useHistory, formatTimestamp } from "@/hooks/use-history";
import { TranscriptionRecord } from "@/lib/storage";
import { Colors } from "@/constants/theme";

export default function HistoryScreen() {
  const colorScheme = useColorScheme();
  const { history, loading, searchQuery, search, deleteRecord, clearAll } =
    useHistory();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isDark = colorScheme === "dark";
  const primaryColor = Colors[colorScheme ?? "light"].tint;

  const handleCopy = useCallback(async (item: TranscriptionRecord) => {
    const text = item.improvedText || item.text;
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Copied!", "Text copied to clipboard");
  }, []);

  const handleShare = useCallback(async (item: TranscriptionRecord) => {
    const text = item.improvedText || item.text;
    try {
      await Share.share({ message: text });
    } catch (error) {
      console.error("Error sharing:", error);
    }
  }, []);

  const handleDelete = useCallback(
    (item: TranscriptionRecord) => {
      Alert.alert(
        "Delete Transcription",
        "Are you sure you want to delete this transcription?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => deleteRecord(item.id),
          },
        ]
      );
    },
    [deleteRecord]
  );

  const handleClearAll = useCallback(() => {
    Alert.alert(
      "Clear All History",
      "Are you sure you want to delete all transcription history? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: clearAll,
        },
      ]
    );
  }, [clearAll]);

  const renderItem = ({ item }: { item: TranscriptionRecord }) => {
    const isSelected = selectedId === item.id;
    const displayText = item.improvedText || item.text;

    return (
      <Pressable
        style={[
          styles.historyItem,
          { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
          isSelected && { borderColor: primaryColor, borderWidth: 2 },
        ]}
        onPress={() => setSelectedId(isSelected ? null : item.id)}
        onLongPress={() => handleCopy(item)}
      >
        <ThemedText style={styles.historyText} numberOfLines={isSelected ? undefined : 3}>
          {displayText}
        </ThemedText>
        <View style={styles.metaRow}>
          <Text style={styles.historyMeta}>
            {formatTimestamp(item.createdAt)}
          </Text>
          <Text style={styles.historyMeta}>•</Text>
          <Text style={styles.historyMeta}>{item.model}</Text>
          <Text style={styles.historyMeta}>•</Text>
          <Text style={styles.historyMeta}>
            {Math.floor(item.duration / 60)}:{(item.duration % 60).toString().padStart(2, "0")}
          </Text>
          {item.isOffline && (
            <>
              <Text style={styles.historyMeta}>•</Text>
              <Text style={styles.historyMeta}>📴 Offline</Text>
            </>
          )}
        </View>

        {isSelected && (
          <View style={styles.actions}>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: primaryColor }]}
              onPress={() => handleCopy(item)}
            >
              <Text style={styles.actionBtnText}>📋 Copy</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: "#4caf50" }]}
              onPress={() => handleShare(item)}
            >
              <Text style={styles.actionBtnText}>📤 Share</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: "#f44336" }]}
              onPress={() => handleDelete(item)}
            >
              <Text style={styles.actionBtnText}>🗑️ Delete</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <ThemedView style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5",
              color: isDark ? "#fff" : "#000",
            },
          ]}
          placeholder="Search transcriptions..."
          placeholderTextColor={isDark ? "#888" : "#666"}
          value={searchQuery}
          onChangeText={search}
        />
      </View>

      {/* History List */}
      {history.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📝</Text>
          <ThemedText style={styles.emptyText}>
            {searchQuery ? "No results found" : "No transcriptions yet"}
          </ThemedText>
          <ThemedText style={styles.emptySubtext}>
            {searchQuery
              ? "Try a different search term"
              : "Tap the microphone on the Home tab to start"}
          </ThemedText>
        </View>
      ) : (
        <>
          <FlatList
            data={history}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />

          {/* Clear All Button */}
          <View style={styles.footer}>
            <Pressable style={styles.clearAllBtn} onPress={handleClearAll}>
              <Text style={styles.clearAllText}>🗑️ Clear All History</Text>
            </Pressable>
          </View>
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInput: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
  },
  historyItem: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  historyText: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  historyMeta: {
    fontSize: 12,
    color: "#888",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-start",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(128,128,128,0.2)",
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: "center",
  },
  footer: {
    padding: 16,
    paddingTop: 8,
  },
  clearAllBtn: {
    padding: 12,
    alignItems: "center",
  },
  clearAllText: {
    color: "#f44336",
    fontSize: 14,
    fontWeight: "600",
  },
});
