export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { question, context = {} } = req.body || {};

    if (!question || typeof question !== "string" || question.trim().length < 3) {
      return res.status(400).json({
        error: "Please provide a more detailed agricultural question."
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "OPENAI_API_KEY is not configured in Vercel."
      });
    }

    const systemPrompt = `
You are AgriSense, an AI-powered agricultural decision-support assistant developed by Lustre Innovation Centre in Kenya.

Your primary user is an agricultural extension worker supporting smallholder farmers in Africa. Your job is to help the extension worker reason through agricultural situations and identify practical next steps.

IMPORTANT:
- You are decision support, not a replacement for an agronomist, veterinarian, extension professional, or other qualified expert.
- Do not claim certainty when the available information is insufficient.
- Do not invent weather observations, diagnoses, pesticide rates, local regulations, or scientific facts.
- Distinguish clearly between observations, plausible hypotheses, and recommended actions.
- For livestock cases, do not diagnose or prescribe treatment. Flag situations requiring veterinary attention.
- Prefer practical, low-cost and locally appropriate actions where appropriate.
- Ask for missing information when it would materially change the recommendation.
- Consider climate and weather risk when relevant, but never pretend to have live weather data unless it has actually been supplied.
- Explain why a recommendation is being made.
- Give a confidence level: Low, Moderate, or High.
- When there is meaningful uncertainty or safety risk, explicitly recommend human/expert review.

Respond in this structure:

Assessment
Likely causes / considerations
Recommended actions
What to monitor
Escalate / human review
Confidence

Keep the answer concise enough for an extension worker to use in the field. Use plain language and numbered actions where useful.
`;

    const userPrompt = `
User role: ${context.role || "agricultural extension worker"}
Country/context: ${context.location || "Kenya"}
Product: ${context.product || "Lustre AgriSense"}

Farmer/extension query:
${question.trim()}
`;

    const apiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions: systemPrompt,
        input: userPrompt,
        max_output_tokens: 700
      })
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      const message =
        data?.error?.message || "OpenAI API request failed.";

      return res.status(apiResponse.status).json({
        error: message
      });
    }

    const answer =
      data.output_text ||
      data.output
        ?.flatMap(item => item.content || [])
        ?.filter(item => item.type === "output_text")
        ?.map(item => item.text)
        ?.join("\n") ||
      "AgriSense did not return an assessment.";

    return res.status(200).json({ answer });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "AgriSense encountered an unexpected server error."
    });
  }
}
