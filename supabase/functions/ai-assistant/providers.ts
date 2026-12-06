export type LlmProviderName = 'gemini' | 'openai_compatible';

export interface ProviderConfig {
  provider: LlmProviderName;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function callConfiguredLlm(
  config: ProviderConfig,
  systemPrompt: string,
  history: ChatTurn[],
  userQuestion: string
): Promise<{ rawText: string; provider: string; model: string }> {
  if (config.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.model
    )}:generateContent`;

    const contents = [
      ...history.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      })),
      {
        role: 'user',
        parts: [{ text: userQuestion }],
      },
    ];

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(25_000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          `Gemini API authentication failed (${res.status}). Verify GEMINI_API_KEY in Supabase secrets.`
        );
      }
      if (res.status === 429) {
        throw new Error('Gemini API rate limit or quota exceeded (429). Retry shortly.');
      }
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== 'string' || !rawText.trim()) {
      throw new Error('Gemini API returned an empty response.');
    }

    return { rawText, provider: 'gemini', model: config.model };
  }

  // OpenAI-compatible provider (OpenAI, Groq, OpenRouter, Together, etc.)
  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: userQuestion },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM provider error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const payload = await res.json();
  const rawText = payload?.choices?.[0]?.message?.content;
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('LLM provider returned an empty completion.');
  }

  return { rawText, provider: 'openai_compatible', model: config.model };
}
