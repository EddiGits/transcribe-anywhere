import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Voice Keyboard",
  slug: "transcribe_anywhere_mobile",
  owner: "edwin007edi",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "voicekeyboard",
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.voicekeyboard.app",
    infoPlist: {
      UIBackgroundModes: ["audio"],
      NSMicrophoneUsageDescription:
        "Voice Keyboard needs microphone access to transcribe your speech to text.",
      NSSpeechRecognitionUsageDescription:
        "Voice Keyboard uses speech recognition to transcribe your voice.",
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#4A90D9",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    edgeToEdgeEnabled: true,
    package: "com.voicekeyboard.app",
    permissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.INTERNET",
      "android.permission.POST_NOTIFICATIONS",
    ],
  },
  web: {
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-av",
      {
        microphonePermission:
          "Voice Keyboard needs microphone access to transcribe your speech.",
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#4A90D9",
        dark: {
          backgroundColor: "#1a1a2e",
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: {
      projectId: "4236777a-1d6c-40ed-b1b8-a25f56dc56ff",
    },
  },
};

export default config;
