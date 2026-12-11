/**
 * Optional Vercel Serverless Function for Penny AI.
 * Receives ONLY anonymized monthly aggregate metrics (never raw SMS, account numbers, or reference IDs).
 * Configure GEMINI_API_KEY in Vercel Environment Variables to activate.
 */
interface ServerlessRequest {
  method?: string;
  body?: {
    question?: string;
    aggregates?: Record<string, unknown>;
  };
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(501).json({ error: 'Server AI key not configured' });
  }

  const question = req.body?.question?.slice(0, 400);
  const aggregates = req.body?.aggregates;
  if (!question || !aggregates) {
    return res.status(400).json({ error: 'Missing question or aggregates' });
  }

  try {
    const prompt = `You are Penny AI, a personal finance assistant for Indian users.
Answer the user's question strictly using the anonymized JSON financial aggregates below. Never invent numbers. Use INR (₹) formatting. Keep the reply concise and actionable.

Aggregates: ${JSON.stringify(aggregates)}
Question: ${question}`;

    const apiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!apiRes.ok) {
      console.warn('Gemini generation request failed', { status: apiRes.status });
      return res.status(502).json({ error: 'AI provider unavailable' });
    }

    const payload = (await apiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const answer = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    return res.status(200).json({ answer: answer ?? null });
  } catch {
    return res.status(500).json({ error: 'Unexpected AI error' });
  }
}

