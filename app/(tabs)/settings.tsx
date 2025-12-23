import { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Switch,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import * as Haptics from "expo-haptics";

import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSettings } from "@/hooks/use-settings";
import { useOverlay } from "@/hooks/use-overlay";
import { testApiKey, WhisperModel } from "@/lib/whisper-api";
import { Colors } from "@/constants/theme";

const MODELS: { value: WhisperModel; label: string; description: string }[] = [
  {
    value: "whisper-1",
    label: "Whisper",
    description: "Standard model, good balance of speed and accuracy",
  },
  {
    value: "gpt-4o-transcribe",
    label: "GPT-4o Transcribe",
    description: "Best accuracy, slower and more expensive",
  },
  {
    value: "gpt-4o-mini-transcribe",
    label: "GPT-4o Mini",
    description: "Faster and cheaper, slightly less accurate",
  },
];

const QUALITY_OPTIONS = [
  { value: "low", label: "Low", description: "16kHz, Mono - Smallest files" },
  { value: "medium", label: "Medium", description: "22kHz, Mono - Balanced" },
  { value: "high", label: "High", description: "44kHz, Stereo - Best quality" },
] as const;

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const { settings, updateSettings, loading } = useSettings();
  const overlay = useOverlay();
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [localApiKey, setLocalApiKey] = useState(settings.apiKey);

  const isDark = colorScheme === "dark";
  const primaryColor = Colors[colorScheme ?? "light"].tint;

  // Wrapper for Quick Access with error handling
  const handleQuickAccessToggle = useCallback(async () => {
    try {
      if (!overlay.isSupported) {
        Alert.alert("Not Supported", "Quick Access is only available on Android");
        return;
      }
      await overlay.toggleQuickAccess();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (error) {
      Alert.alert("Error", `Failed to toggle Quick Access: ${error}`);
    }
  }, [overlay]);

  // Wrapper for Overlay with error handling
  const handleOverlayToggle = useCallback(async () => {
    try {
      if (!overlay.isSupported) {
        Alert.alert("Not Supported", "Overlay is only available on Android");
        return;
      }
      await overlay.toggleOverlay();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (error) {
      Alert.alert("Error", `Failed to toggle Overlay: ${error}`);
    }
  }, [overlay]);

  const handleTestApiKey = useCallback(async () => {
    if (!localApiKey.trim()) {
      Alert.alert("Error", "Please enter an API key first");
      return;
    }

    setTestingKey(true);
    const isValid = await testApiKey(localApiKey.trim());
    setTestingKey(false);

    if (isValid) {
      await updateSettings({ apiKey: localApiKey.trim() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Success", "API key is valid and saved!");
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Error", "Invalid API key. Please check and try again.");
    }
  }, [localApiKey, updateSettings]);

  const handleSaveApiKey = useCallback(async () => {
    await updateSettings({ apiKey: localApiKey.trim() });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Saved", "API key saved");
  }, [localApiKey, updateSettings]);

  if (loading) {
    return (
      <ThemedView style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color={primaryColor} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Quick Access Notification - Android Only (Recommended) */}
        {Platform.OS === "android" && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Quick Access</ThemedText>
            <ThemedText style={styles.sectionDescription}>
              Shows a notification with a record button - works everywhere!
            </ThemedText>

            <View
              style={[
                styles.overlayCard,
                { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
              ]}
            >
              <View style={styles.overlayStatus}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: overlay.isQuickAccessRunning ? "#4caf50" : "#888",
                    },
                  ]}
                />
                <ThemedText style={styles.overlayStatusText}>
                  {overlay.isQuickAccessRunning ? "Quick Access Active" : "Quick Access Inactive"}
                </ThemedText>
              </View>

              <Pressable
                style={[
                  styles.overlayButton,
                  {
                    backgroundColor: overlay.isQuickAccessRunning ? "#f44336" : primaryColor,
                  },
                ]}
                onPress={handleQuickAccessToggle}
              >
                <Text style={styles.overlayButtonText}>
                  {overlay.isQuickAccessRunning ? "Stop Quick Access" : "Start Quick Access"}
                </Text>
              </Pressable>

              <Text style={styles.overlayHint}>
                {overlay.isQuickAccessRunning
                  ? "Pull down notifications and tap Record to transcribe."
                  : "No special permissions needed. Tap notification to record."}
              </Text>
            </View>
          </View>
        )}

        {/* Floating Overlay Section - Android Only */}
        {Platform.OS === "android" && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Floating Button</ThemedText>
            <ThemedText style={styles.sectionDescription}>
              Enable a floating button that works over all apps (requires permission)
            </ThemedText>

            <View
              style={[
                styles.overlayCard,
                { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
              ]}
            >
              <View style={styles.overlayStatus}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: overlay.isRunning ? "#4caf50" : "#888",
                    },
                  ]}
                />
                <ThemedText style={styles.overlayStatusText}>
                  {overlay.isRunning ? "Overlay Active" : "Overlay Inactive"}
                </ThemedText>
              </View>

              {!overlay.hasPermission && (
                <Text style={styles.permissionWarning}>
                  Requires "Display over other apps" permission
                </Text>
              )}

              <Pressable
                style={[
                  styles.overlayButton,
                  {
                    backgroundColor: overlay.isRunning ? "#f44336" : primaryColor,
                    opacity: overlay.hasPermission ? 1 : 0.6,
                  },
                ]}
                onPress={handleOverlayToggle}
              >
                <Text style={styles.overlayButtonText}>
                  {overlay.isRunning ? "Stop Overlay" : "Start Overlay"}
                </Text>
              </Pressable>

              <Text style={styles.overlayHint}>
                {overlay.isRunning
                  ? "Tap the floating button to record. Drag to move it."
                  : overlay.hasPermission
                    ? "Start the overlay to use Voice Keyboard anywhere."
                    : "Use Quick Access above if this doesn't work on your device."}
              </Text>
            </View>
          </View>
        )}

        {/* API Key Section */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>OpenAI API Key</ThemedText>
          <ThemedText style={styles.sectionDescription}>
            Get your API key from{" "}
            <Text style={{ color: primaryColor }}>platform.openai.com</Text>
          </ThemedText>

          <View
            style={[
              styles.inputContainer,
              { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
            ]}
          >
            <TextInput
              style={[styles.input, { color: isDark ? "#fff" : "#000" }]}
              placeholder="sk-..."
              placeholderTextColor={isDark ? "#666" : "#999"}
              value={localApiKey}
              onChangeText={setLocalApiKey}
              secureTextEntry={!showApiKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={styles.eyeButton}
              onPress={() => setShowApiKey(!showApiKey)}
            >
              <Text>{showApiKey ? "👁️" : "👁️‍🗨️"}</Text>
            </Pressable>
          </View>

          <View style={styles.buttonRow}>
            <Pressable
              style={[styles.button, { backgroundColor: primaryColor }]}
              onPress={handleTestApiKey}
              disabled={testingKey}
            >
              {testingKey ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Test Key</Text>
              )}
            </Pressable>
            <Pressable
              style={[
                styles.button,
                { backgroundColor: isDark ? "#333" : "#ddd" },
              ]}
              onPress={handleSaveApiKey}
            >
              <Text style={[styles.buttonText, { color: isDark ? "#fff" : "#333" }]}>
                Save
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Model Selection */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Transcription Model</ThemedText>
          {MODELS.map((model) => (
            <Pressable
              key={model.value}
              style={[
                styles.optionCard,
                { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
                settings.model === model.value && {
                  borderColor: primaryColor,
                  borderWidth: 2,
                },
              ]}
              onPress={() => updateSettings({ model: model.value })}
            >
              <View style={styles.optionHeader}>
                <ThemedText style={styles.optionLabel}>{model.label}</ThemedText>
                {settings.model === model.value && (
                  <Text style={{ color: primaryColor }}>✓</Text>
                )}
              </View>
              <Text style={styles.optionDescription}>{model.description}</Text>
            </Pressable>
          ))}
        </View>

        {/* Audio Quality */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Audio Quality</ThemedText>
          {QUALITY_OPTIONS.map((option) => (
            <Pressable
              key={option.value}
              style={[
                styles.optionCard,
                { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
                settings.audioQuality === option.value && {
                  borderColor: primaryColor,
                  borderWidth: 2,
                },
              ]}
              onPress={() => updateSettings({ audioQuality: option.value })}
            >
              <View style={styles.optionHeader}>
                <ThemedText style={styles.optionLabel}>{option.label}</ThemedText>
                {settings.audioQuality === option.value && (
                  <Text style={{ color: primaryColor }}>✓</Text>
                )}
              </View>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </Pressable>
          ))}
        </View>

        {/* Behavior Settings */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Behavior</ThemedText>

          <View
            style={[
              styles.toggleRow,
              { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
            ]}
          >
            <View style={styles.toggleInfo}>
              <ThemedText style={styles.toggleLabel}>Auto Copy</ThemedText>
              <Text style={styles.toggleDescription}>
                Automatically copy transcribed text to clipboard
              </Text>
            </View>
            <Switch
              value={settings.autoCopy}
              onValueChange={(value) => updateSettings({ autoCopy: value })}
              trackColor={{ false: "#767577", true: primaryColor }}
            />
          </View>

          <View
            style={[
              styles.toggleRow,
              { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
            ]}
          >
            <View style={styles.toggleInfo}>
              <ThemedText style={styles.toggleLabel}>Auto Improve</ThemedText>
              <Text style={styles.toggleDescription}>
                Automatically enhance text with AI after transcription
              </Text>
            </View>
            <Switch
              value={settings.autoImprove}
              onValueChange={(value) => updateSettings({ autoImprove: value })}
              trackColor={{ false: "#767577", true: primaryColor }}
            />
          </View>

          <View
            style={[
              styles.toggleRow,
              { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
            ]}
          >
            <View style={styles.toggleInfo}>
              <ThemedText style={styles.toggleLabel}>Offline Mode</ThemedText>
              <Text style={styles.toggleDescription}>
                Use device speech recognition when offline
              </Text>
            </View>
            <Switch
              value={settings.offlineMode}
              onValueChange={(value) => updateSettings({ offlineMode: value })}
              trackColor={{ false: "#767577", true: primaryColor }}
            />
          </View>
        </View>

        {/* Improvement Prompt */}
        {settings.autoImprove && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Improvement Prompt</ThemedText>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5",
                  color: isDark ? "#fff" : "#000",
                },
              ]}
              multiline
              numberOfLines={4}
              value={settings.improvePrompt}
              onChangeText={(text) => updateSettings({ improvePrompt: text })}
              placeholder="Enter custom prompt for text improvement..."
              placeholderTextColor={isDark ? "#666" : "#999"}
            />
          </View>
        )}

        {/* About */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>About</ThemedText>
          <View
            style={[
              styles.aboutCard,
              { backgroundColor: isDark ? "#1a1a1a" : "#f5f5f5" },
            ]}
          >
            <Text style={styles.aboutIcon}>🎙️</Text>
            <ThemedText style={styles.aboutName}>Voice Keyboard</ThemedText>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
            <Text style={styles.aboutDescription}>
              Speak anywhere, type nowhere. Transcribe your voice to text with
              AI-powered accuracy.
            </Text>
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
  },
  sectionDescription: {
    fontSize: 13,
    opacity: 0.7,
    marginBottom: 12,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    height: 48,
    fontSize: 16,
  },
  eyeButton: {
    padding: 8,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  button: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  optionCard: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  optionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  optionDescription: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  toggleInfo: {
    flex: 1,
    marginRight: 12,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  toggleDescription: {
    fontSize: 12,
    color: "#888",
    marginTop: 2,
  },
  textArea: {
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: "top",
  },
  aboutCard: {
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
  },
  aboutIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  aboutName: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 4,
  },
  aboutVersion: {
    fontSize: 13,
    color: "#888",
    marginBottom: 12,
  },
  aboutDescription: {
    fontSize: 13,
    color: "#888",
    textAlign: "center",
    lineHeight: 20,
  },
  overlayCard: {
    padding: 16,
    borderRadius: 12,
  },
  overlayStatus: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  overlayStatusText: {
    fontSize: 15,
    fontWeight: "600",
  },
  permissionWarning: {
    color: "#ff9800",
    fontSize: 13,
    marginBottom: 12,
  },
  overlayButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  overlayButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  overlayHint: {
    fontSize: 12,
    color: "#888",
    textAlign: "center",
  },
});
