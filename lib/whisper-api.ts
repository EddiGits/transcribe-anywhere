export type WhisperModel = "whisper-1" | "gpt-4o-transcribe" | "gpt-4o-mini-transcribe";

export interface TranscriptionResult {
  text: string;
  language?: string;
  duration?: number;
  error?: string;
}

export interface TranscriptionOptions {
  apiKey: string;
  model?: WhisperModel;
  language?: string;
  prompt?: string;
}

const OPENAI_API_URL = "https://api.openai.com/v1/audio/transcriptions";

export async function transcribeAudio(
  audioUri: string,
  options: TranscriptionOptions
): Promise<TranscriptionResult> {
  const { apiKey, model = "whisper-1", language, prompt } = options;

  if (!apiKey) {
    return { text: "", error: "API key is required" };
  }

  if (!audioUri) {
    return { text: "", error: "Audio file not found" };
  }

  try {
    // Create form data
    const formData = new FormData();

    // For React Native, we need to use the file URI directly
    const fileName = audioUri.split("/").pop() || "audio.m4a";
    const fileType = getAudioMimeType(fileName);

    formData.append("file", {
      uri: audioUri,
      type: fileType,
      name: fileName,
    } as any);

    formData.append("model", model);

    if (language) {
      formData.append("language", language);
    }

    if (prompt) {
      formData.append("prompt", prompt);
    }

    // Make the API request
    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        // Don't set Content-Type header - let fetch set it with the boundary
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage =
        errorData.error?.message || `API error: ${response.status}`;
      return { text: "", error: errorMessage };
    }

    const data = await response.json();
    return {
      text: data.text || "",
      language: data.language,
      duration: data.duration,
    };
  } catch (error) {
    console.error("Transcription error:", error);
    return {
      text: "",
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function testApiKey(apiKey: string): Promise<boolean> {
  try {
    // Test by making a simple models request
    const response = await fetch("https://api.openai.com/v1/models", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}

function getAudioMimeType(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "m4a":
      return "audio/m4a";
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "webm":
      return "audio/webm";
    case "ogg":
      return "audio/ogg";
    case "flac":
      return "audio/flac";
    default:
      return "audio/m4a";
  }
}
