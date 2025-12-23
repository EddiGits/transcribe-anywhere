import { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";

import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSettings } from "@/hooks/use-settings";
import { useHistory, formatTimestamp } from "@/hooks/use-history";
import { useRecording, formatDuration } from "@/hooks/use-recording";
import { setOnNotificationRecord } from "@/hooks/use-overlay";
import { transcribeAudio } from "@/lib/whisper-api";
import { improveText } from "@/lib/text-improvement";
import { Colors } from "@/constants/theme";

type TranscriptionState = "idle" | "recording" | "transcribing" | "done";

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const { settings, hasApiKey } = useSettings();
  const { recentHistory, addRecord } = useHistory();
  const recording = useRecording(settings.audioQuality);

  const [transcriptionState, setTranscriptionState] =
    useState<TranscriptionState>("idle");
  const [currentText, setCurrentText] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Keep track of callbacks for notification record
  const handleRecordRef = useRef<(() => void) | null>(null);
  const handleStopRef = useRef<(() => void) | null>(null);

  const handleRecord = useCallback(async () => {
    if (!hasApiKey && !settings.offlineMode) {
      Alert.alert(
        "API Key Required",
        "Please add your OpenAI API key in Settings to use transcription.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Go to Settings", onPress: () => router.push("/settings") },
        ]
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setError(null);
    setCurrentText("");

    const success = await recording.startRecording();
    if (success) {
      setTranscriptionState("recording");
    }
  }, [hasApiKey, settings.offlineMode, recording, router]);

  const handleStop = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTranscriptionState("transcribing");

    const audioUri = await recording.stopRecording();

    if (!audioUri) {
      setError("Failed to save recording");
      setTranscriptionState("idle");
      return;
    }

    try {
      // Transcribe audio
      const result = await transcribeAudio(audioUri, {
        apiKey: settings.apiKey,
        model: settings.model,
      });

      if (result.error) {
        setError(result.error);
        setTranscriptionState("idle");
        return;
      }

      let finalText = result.text;

      // Optionally improve text
      if (settings.autoImprove && finalText) {
        const improved = await improveText(finalText, {
          apiKey: settings.apiKey,
          prompt: settings.improvePrompt,
        });
        if (!improved.error && improved.text) {
          finalText = improved.text;
        }
      }

      setCurrentText(finalText);
      setTranscriptionState("done");

      // Auto-copy to clipboard
      if (settings.autoCopy && finalText) {
        await Clipboard.setStringAsync(finalText);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Save to history
      await addRecord({
        text: result.text,
        improvedText: settings.autoImprove ? finalText : undefined,
        audioUri,
        duration: recording.duration,
        model: settings.model,
        isOffline: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed");
      setTranscriptionState("idle");
    }
  }, [recording, settings, addRecord]);

  const handleCancel = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    recording.cancelRecording();
    setTranscriptionState("idle");
    setCurrentText("");
  }, [recording]);

  const handleCopy = useCallback(async () => {
    if (currentText) {
      await Clipboard.setStringAsync(currentText);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Copied!", "Text copied to clipboard");
    }
  }, [currentText]);

  const handleDone = useCallback(() => {
    setTranscriptionState("idle");
    setCurrentText("");
  }, []);

  const copyHistoryItem = useCallback(async (text: string) => {
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Copied!", "Text copied to clipboard");
  }, []);

  // Update refs for notification callback
  handleRecordRef.current = handleRecord;
  handleStopRef.current = handleStop;

  // Register notification record callback
  useEffect(() => {
    const handleNotificationRecord = () => {
      // Toggle recording - start if idle, stop if recording
      if (handleRecordRef.current) {
        handleRecordRef.current();
      }
    };

    setOnNotificationRecord(handleNotificationRecord);

    return () => {
      setOnNotificationRecord(null);
    };
  }, []);

  const isDark = colorScheme === "dark";
  const primaryColor = Colors[colorScheme ?? "light"].tint;

  return (
    <ThemedView style={styles.container}>
      {/* Status Banner */}
      {!hasApiKey && !settings.offlineMode && (
        <Pressable
          style={[styles.banner, { backgroundColor: "#ff9800" }]}
          onPress={() => router.push("/settings")}
        >
          <Text style={styles.bannerText}>
            ⚠️ Add your OpenAI API key in Settings to get started
          </Text>
        </Pressable>
      )}

      {/* Main Content */}
      <View style={styles.content}>
        {/* Recording Button Area */}
        <View style={styles.recordArea}>
          {transcriptionState === "idle" && (
            <>
              <Pressable
                style={[styles.recordButton, { backgroundColor: primaryColor }]}
                onPress={handleRecord}
              >
                <Text style={styles.recordButtonIcon}>🎙️</Text>
              </Pressable>
              <ThemedText style={styles.recordHint}>
                Tap to start recording
              </ThemedText>
            </>
          )}

          {transcriptionState === "recording" && (
            <>
              <View style={styles.recordingIndicator}>
                <View
                  style={[styles.recordingDot, { backgroundColor: "#ff4444" }]}
                />
                <ThemedText style={styles.recordingTime}>
                  {formatDuration(recording.duration)}
                </ThemedText>
              </View>
              <View style={styles.recordingControls}>
                <Pressable
                  style={[styles.controlButton, { backgroundColor: "#ff4444" }]}
                  onPress={handleStop}
                >
                  <Text style={styles.controlButtonText}>⏹️ Stop</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.controlButton,
                    { backgroundColor: isDark ? "#444" : "#ddd" },
                  ]}
                  onPress={handleCancel}
                >
                  <Text
                    style={[
                      styles.controlButtonText,
                      { color: isDark ? "#fff" : "#333" },
                    ]}
                  >
                    ✕ Cancel
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {transcriptionState === "transcribing" && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={primaryColor} />
              <ThemedText style={styles.loadingText}>
                Transcribing...
              </ThemedText>
            </View>
          )}

          {transcriptionState === "done" && (
            <View style={styles.resultContainer}>
              <ScrollView
                style={[
                  styles.resultScroll,
                  { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
                ]}
              >
                <ThemedText style={styles.resultText}>{currentText}</ThemedText>
              </ScrollView>
              <View style={styles.resultActions}>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: primaryColor }]}
                  onPress={handleCopy}
                >
                  <Text style={styles.actionButtonText}>📋 Copy</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.actionButton,
                    { backgroundColor: isDark ? "#444" : "#ddd" },
                  ]}
                  onPress={handleDone}
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      { color: isDark ? "#fff" : "#333" },
                    ]}
                  >
                    ✓ Done
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Error Display */}
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>❌ {error}</Text>
          </View>
        )}

        {/* Recent History */}
        {transcriptionState === "idle" && recentHistory.length > 0 && (
          <View style={styles.historySection}>
            <ThemedText style={styles.sectionTitle}>Recent</ThemedText>
            {recentHistory.map((item) => (
              <Pressable
                key={item.id}
                style={[
                  styles.historyItem,
                  { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
                ]}
                onPress={() => copyHistoryItem(item.improvedText || item.text)}
              >
                <ThemedText style={styles.historyText} numberOfLines={2}>
                  {item.improvedText || item.text}
                </ThemedText>
                <Text style={styles.historyMeta}>
                  {formatTimestamp(item.createdAt)} • {item.model}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  banner: {
    padding: 12,
    alignItems: "center",
  },
  bannerText: {
    color: "#fff",
    fontWeight: "600",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  recordArea: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 250,
  },
  recordButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  recordButtonIcon: {
    fontSize: 48,
  },
  recordHint: {
    marginTop: 16,
    fontSize: 16,
    opacity: 0.7,
  },
  recordingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  recordingTime: {
    fontSize: 32,
    fontWeight: "bold",
    fontVariant: ["tabular-nums"],
  },
  recordingControls: {
    flexDirection: "row",
    gap: 16,
  },
  controlButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  controlButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  loadingContainer: {
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  resultContainer: {
    width: "100%",
    maxHeight: 300,
  },
  resultScroll: {
    borderRadius: 12,
    padding: 16,
    maxHeight: 200,
  },
  resultText: {
    fontSize: 16,
    lineHeight: 24,
  },
  resultActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginTop: 16,
  },
  actionButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  errorContainer: {
    backgroundColor: "#ffebee",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  errorText: {
    color: "#c62828",
    textAlign: "center",
  },
  historySection: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
  },
  historyItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  historyText: {
    fontSize: 14,
    marginBottom: 4,
  },
  historyMeta: {
    fontSize: 12,
    color: "#888",
  },
});
