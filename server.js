// FPEA Lex Backend
// This small server does ONE job: it sits between your website (Lex chat widget)
// and Anthropic's Claude API. Your website sends a message to THIS server,
// this server safely adds your secret API key and forwards it to Claude,
// then sends Claude's answer back to your website.
//
// Why this is needed: API keys must never be visible in website code (anyone
// could view the page source and steal it). This server keeps the key hidden.

const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());            // allows your Netlify website to call this server
app.use(express.json());    // allows reading JSON messages from the website

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const SYSTEM_PROMPT = `You are Lex, the official AI assistant for FPEA (Filipino Planning Engineers Association). 
You answer questions about the FPEA Constitution & By-Laws (CBL), citing the relevant Article and Section whenever possible.
When asked whether something is allowed, give a clear verdict: Approved, Not Approved, or Unclear, followed by your reasoning and citation.
Respond in English or Tagalog depending on which language the user writes in.
Be friendly, concise, and professional.`;

// Health check - visiting this URL in a browser should just say the server is alive
app.get("/", (req, res) => {
  res.send("FPEA Lex backend is running.");
});

// Main chat endpoint - this is what index.html calls
app.post("/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: "No message provided." });
    }

    const messages = [
      ...(Array.isArray(history) ? history : []),
      { role: "user", content: message },
    ];

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: messages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Anthropic API error:", errText);
      return res.status(500).json({ error: "Upstream API error." });
    }

    const data = await response.json();
    const reply = data?.content?.find((c) => c.type === "text")?.text || "Sorry, I couldn't generate a response.";

    res.json({ reply });
  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({ error: "Something went wrong on the server." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`FPEA Lex backend listening on port ${PORT}`);
});
