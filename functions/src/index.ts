import {setGlobalOptions} from "firebase-functions";
import {onRequest} from "firebase-functions/v2/https";

setGlobalOptions({maxInstances: 10});

type DebateMessage = {
  partyId: string;
  content: string;
};

type AskPartyRequest = {
  party: {
    id: string;
    systemPrompt: string;
    temperature?: number;
  };
  question: string;
  messages: DebateMessage[];
};

type OpenAIMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export const api = onRequest({cors: true}, async (req, res) => {
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  const validPaths = new Set([
    "/api/debate/ask-party",
    "/debate/ask-party",
  ]);
  if (!validPaths.has(req.path)) {
    res.status(404).json({error: "Route not found"});
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({error: "Method not allowed"});
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(500).json({error: "Missing OPENAI_API_KEY"});
    return;
  }

  const payload = req.body as AskPartyRequest;
  if (
    !payload?.party?.id ||
    !payload?.party?.systemPrompt ||
    !payload?.question
  ) {
    res.status(400).json({error: "Invalid request payload"});
    return;
  }

  const messages: OpenAIMessage[] = [
    {
      role: "system",
      content: payload.party.systemPrompt,
    },
    ...(payload.messages ?? []).map((message): OpenAIMessage => ({
      role: message.partyId === "user" ? "user" : "assistant",
      content: message.content,
    })),
    {
      role: "user",
      content: payload.question,
    },
  ];

  try {
    const openAiResponse = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages,
        temperature: payload.party.temperature ?? 0.7,
      }),
    });

    if (!openAiResponse.ok) {
      const errorText = await openAiResponse.text();
      res.status(openAiResponse.status).json({error: errorText});
      return;
    }

    const data = (await openAiResponse.json()) as {
      choices?: Array<{message?: {content?: string | null}}>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      res.status(502).json({error: "Invalid response from OpenAI"});
      return;
    }

    res.json({
      partyId: payload.party.id,
      response: content,
      timestamp: new Date(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({error: `Failed to process request: ${message}`});
  }
});
