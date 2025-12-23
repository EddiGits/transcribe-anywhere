const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

export interface ImprovementOptions {
  apiKey: string;
  prompt?: string;
}

export interface ImprovementResult {
  text: string;
  error?: string;
}

const DEFAULT_PROMPT = `Please improve the following transcribed text for clarity, grammar, and punctuation while preserving the original meaning. Only return the improved text without any explanation:`;

export async function improveText(
  text: string,
  options: ImprovementOptions
): Promise<ImprovementResult> {
  const { apiKey, prompt = DEFAULT_PROMPT } = options;

  if (!apiKey) {
    return { text: "", error: "API key is required" };
  }

  if (!text.trim()) {
    return { text: "", error: "No text to improve" };
  }

  try {
    const response = await fetch(OPENAI_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a helpful assistant that improves transcribed text for clarity and correctness. Only return the improved text without any additional commentary.",
          },
          {
            role: "user",
            content: `${prompt}\n\n${text}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage =
        errorData.error?.message || `API error: ${response.status}`;
      return { text: "", error: errorMessage };
    }

    const data = await response.json();
    const improvedText = data.choices?.[0]?.message?.content?.trim() || "";

    return { text: improvedText };
  } catch (error) {
    console.error("Text improvement error:", error);
    return {
      text: "",
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}
