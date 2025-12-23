import { useState, useRef, useCallback, useEffect } from "react";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";

export type RecordingQuality = "low" | "medium" | "high";

interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  audioUri: string | null;
  error: string | null;
}

const QUALITY_SETTINGS: Record<
  RecordingQuality,
  Audio.RecordingOptions
> = {
  low: {
    android: {
      extension: ".m4a",
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 64000,
    },
    ios: {
      extension: ".m4a",
      outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
      audioQuality: Audio.IOSAudioQuality.LOW,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 64000,
    },
    web: {
      mimeType: "audio/webm",
      bitsPerSecond: 64000,
    },
  },
  medium: {
    android: {
      extension: ".m4a",
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 22050,
      numberOfChannels: 1,
      bitRate: 128000,
    },
    ios: {
      extension: ".m4a",
      outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
      audioQuality: Audio.IOSAudioQuality.MEDIUM,
      sampleRate: 22050,
      numberOfChannels: 1,
      bitRate: 128000,
    },
    web: {
      mimeType: "audio/webm",
      bitsPerSecond: 128000,
    },
  },
  high: {
    android: {
      extension: ".m4a",
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 256000,
    },
    ios: {
      extension: ".m4a",
      outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
      audioQuality: Audio.IOSAudioQuality.HIGH,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 256000,
    },
    web: {
      mimeType: "audio/webm",
      bitsPerSecond: 256000,
    },
  },
};

export function useRecording(quality: RecordingQuality = "medium") {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    audioUri: null,
    error: null,
  });

  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => {});
      }
    };
  }, []);

  const requestPermissions = async (): Promise<boolean> => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      return status === "granted";
    } catch (error) {
      console.error("Error requesting permissions:", error);
      return false;
    }
  };

  const startRecording = useCallback(async () => {
    try {
      // Request permissions
      const hasPermission = await requestPermissions();
      if (!hasPermission) {
        setState((prev) => ({
          ...prev,
          error: "Microphone permission denied",
        }));
        return false;
      }

      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Create recording
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(QUALITY_SETTINGS[quality]);
      await recording.startAsync();

      recordingRef.current = recording;

      // Start duration timer
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          duration: Math.floor((Date.now() - startTime) / 1000),
        }));
      }, 100);

      setState({
        isRecording: true,
        isPaused: false,
        duration: 0,
        audioUri: null,
        error: null,
      });

      return true;
    } catch (error) {
      console.error("Error starting recording:", error);
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Failed to start recording",
      }));
      return false;
    }
  }, [quality]);

  const pauseRecording = useCallback(async () => {
    if (!recordingRef.current || !state.isRecording) return;

    try {
      await recordingRef.current.pauseAsync();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setState((prev) => ({ ...prev, isPaused: true }));
    } catch (error) {
      console.error("Error pausing recording:", error);
    }
  }, [state.isRecording]);

  const resumeRecording = useCallback(async () => {
    if (!recordingRef.current || !state.isPaused) return;

    try {
      await recordingRef.current.startAsync();

      // Resume timer
      const pausedDuration = state.duration;
      const resumeTime = Date.now();
      timerRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          duration:
            pausedDuration + Math.floor((Date.now() - resumeTime) / 1000),
        }));
      }, 100);

      setState((prev) => ({ ...prev, isPaused: false }));
    } catch (error) {
      console.error("Error resuming recording:", error);
    }
  }, [state.isPaused, state.duration]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (!recordingRef.current) return null;

    try {
      // Stop timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // Stop recording
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();

      recordingRef.current = null;

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      setState((prev) => ({
        ...prev,
        isRecording: false,
        isPaused: false,
        audioUri: uri,
      }));

      return uri;
    } catch (error) {
      console.error("Error stopping recording:", error);
      setState((prev) => ({
        ...prev,
        isRecording: false,
        isPaused: false,
        error: error instanceof Error ? error.message : "Failed to stop recording",
      }));
      return null;
    }
  }, []);

  const cancelRecording = useCallback(async () => {
    if (!recordingRef.current) return;

    try {
      // Stop timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // Stop and discard recording
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();

      // Delete the file
      if (uri) {
        await FileSystem.deleteAsync(uri, { idempotent: true });
      }

      recordingRef.current = null;

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      setState({
        isRecording: false,
        isPaused: false,
        duration: 0,
        audioUri: null,
        error: null,
      });
    } catch (error) {
      console.error("Error canceling recording:", error);
    }
  }, []);

  const reset = useCallback(() => {
    setState({
      isRecording: false,
      isPaused: false,
      duration: 0,
      audioUri: null,
      error: null,
    });
  }, []);

  return {
    ...state,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
    reset,
  };
}

// Format duration as MM:SS
export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}
