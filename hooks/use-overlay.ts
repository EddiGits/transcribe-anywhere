import { useEffect, useState, useCallback } from "react";
import { NativeModules, NativeEventEmitter, Platform } from "react-native";

const { OverlayModule } = NativeModules;

// Debug: Log if module is available
if (Platform.OS === "android") {
  console.log("OverlayModule available:", !!OverlayModule);
}

interface OverlayState {
  hasPermission: boolean;
  isRunning: boolean;
  isRecording: boolean;
  isQuickAccessRunning: boolean;
}

// Callback for when notification record button is pressed
let onNotificationRecordCallback: (() => void) | null = null;

export function setOnNotificationRecord(callback: (() => void) | null) {
  onNotificationRecordCallback = callback;
}

export function useOverlay() {
  const [state, setState] = useState<OverlayState>({
    hasPermission: false,
    isRunning: false,
    isRecording: false,
    isQuickAccessRunning: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS !== "android") {
      setLoading(false);
      return;
    }

    checkStatus();

    // Listen for recording toggle events from native overlay
    const eventEmitter = new NativeEventEmitter(OverlayModule);
    const subscription = eventEmitter.addListener(
      "onRecordingToggle",
      (event: { isRecording: boolean }) => {
        setState((prev) => ({ ...prev, isRecording: event.isRecording }));
      }
    );

    // Listen for notification record button press
    const notificationSubscription = eventEmitter.addListener(
      "onNotificationRecord",
      () => {
        if (onNotificationRecordCallback) {
          onNotificationRecordCallback();
        }
      }
    );

    return () => {
      subscription.remove();
      notificationSubscription.remove();
    };
  }, []);

  const checkStatus = useCallback(async () => {
    if (Platform.OS !== "android" || !OverlayModule) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [hasPermission, isRunning, isQuickAccessRunning] = await Promise.all([
        OverlayModule.checkOverlayPermission(),
        OverlayModule.isOverlayRunning(),
        OverlayModule.isQuickAccessRunning(),
      ]);
      setState((prev) => ({ ...prev, hasPermission, isRunning, isQuickAccessRunning }));
    } catch (error) {
      console.error("Error checking overlay status:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android" || !OverlayModule) {
      return false;
    }

    try {
      const granted = await OverlayModule.requestOverlayPermission();
      if (granted) {
        setState((prev) => ({ ...prev, hasPermission: true }));
      }
      return granted;
    } catch (error) {
      console.error("Error requesting overlay permission:", error);
      return false;
    }
  }, []);

  const startOverlay = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android" || !OverlayModule) {
      return false;
    }

    try {
      await OverlayModule.startOverlay();
      setState((prev) => ({ ...prev, isRunning: true }));
      return true;
    } catch (error) {
      console.error("Error starting overlay:", error);
      return false;
    }
  }, []);

  const stopOverlay = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android" || !OverlayModule) {
      return false;
    }

    try {
      await OverlayModule.stopOverlay();
      setState((prev) => ({ ...prev, isRunning: false, isRecording: false }));
      return true;
    } catch (error) {
      console.error("Error stopping overlay:", error);
      return false;
    }
  }, []);

  const toggleOverlay = useCallback(async () => {
    if (state.isRunning) {
      await stopOverlay();
    } else {
      if (!state.hasPermission) {
        await requestPermission();
        // Re-check permission after user returns from settings
        setTimeout(checkStatus, 1000);
        return;
      }
      await startOverlay();
    }
  }, [state.isRunning, state.hasPermission, startOverlay, stopOverlay, requestPermission, checkStatus]);

  // Quick Access (notification-based) - no special permission required
  const startQuickAccess = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android") {
      console.log("startQuickAccess: Not Android");
      return false;
    }
    if (!OverlayModule) {
      console.error("startQuickAccess: OverlayModule is null/undefined");
      throw new Error("Native module not available. Please restart the app.");
    }

    try {
      console.log("startQuickAccess: Calling native module...");
      await OverlayModule.startQuickAccess();
      console.log("startQuickAccess: Success");
      setState((prev) => ({ ...prev, isQuickAccessRunning: true }));
      return true;
    } catch (error) {
      console.error("Error starting quick access:", error);
      throw error;
    }
  }, []);

  const stopQuickAccess = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android" || !OverlayModule) {
      return false;
    }

    try {
      await OverlayModule.stopQuickAccess();
      setState((prev) => ({ ...prev, isQuickAccessRunning: false }));
      return true;
    } catch (error) {
      console.error("Error stopping quick access:", error);
      return false;
    }
  }, []);

  const toggleQuickAccess = useCallback(async () => {
    if (state.isQuickAccessRunning) {
      await stopQuickAccess();
    } else {
      await startQuickAccess();
    }
  }, [state.isQuickAccessRunning, startQuickAccess, stopQuickAccess]);

  return {
    ...state,
    loading,
    isSupported: Platform.OS === "android",
    requestPermission,
    startOverlay,
    stopOverlay,
    toggleOverlay,
    startQuickAccess,
    stopQuickAccess,
    toggleQuickAccess,
    checkStatus,
  };
}
