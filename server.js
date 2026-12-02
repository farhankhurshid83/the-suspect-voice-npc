require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const { GoogleGenAI } = require('@google/genai');
const { buildSystemPrompt, WELCOME_GREETING, PRESSURE_KEYWORDS, stageFor } = require('./prompt');

const PORT = process.env.PORT || 8080;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const app = express();
app.use(express.urlencoded({ extended: false }));

app.get('/', (req, res) => res.send('The Suspect is listening.'));

app.post('/twiml', (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const wsUrl = `wss://${host}/ws`;
  res.type('text/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="${wsUrl}"
      welcomeGreeting="${WELCOME_GREETING}"
      ttsProvider="Google" voice="en-US-Neural2-D"
      transcriptionProvider="Google" language="en-US"
      interruptible="true" />
  </Connect>
</Response>`);
});

const server = app.listen(PORT, () => console.log(`Listening on :${PORT}`));
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const session = {
    history: [],
    pressure: 0,
    seenKeywords: new Set(),
    confessed: false,
    busy: false,
  };

  const sendText = (token, last) => ws.send(JSON.stringify({ type: 'text', token, last }));

  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'setup') { console.log('Call started:', msg.callSid); return; }
    if (msg.type === 'interrupt') return;
    if (msg.type !== 'prompt' || !msg.voicePrompt) return;
    if (session.busy) return;
    session.busy = true;

    const callerText = msg.voicePrompt.trim();

    const low = callerText.toLowerCase();
    for (const kw of PRESSURE_KEYWORDS) {
      if (low.includes(kw) && !session.seenKeywords.has(kw)) {
        session.seenKeywords.add(kw);
        session.pressure += 1;
      }
    }
    const stage = stageFor(session.pressure, session.seenKeywords);

    session.history.push({ role: 'user', parts: [{ text: callerText }] });
    if (session.history.length > 24) session.history = session.history.slice(-24);

    try {
      const stream = await ai.models.generateContentStream({
        model: MODEL,
        contents: session.history,
        config: {
          systemInstruction: buildSystemPrompt(stage),
          temperature: 0.9,
          maxOutputTokens: 120,
        },
      });
      let full = '';
      for await (const chunk of stream) {
        const t = chunk.text || '';
        if (t) { full += t; sendText(t, false); }
      }
      sendText('', true);
      session.history.push({ role: 'model', parts: [{ text: full }] });

      if (stage === 3 && !session.confessed) {
        session.confessed = true;
        setTimeout(() => {
          try { ws.send(JSON.stringify({ type: 'end', handoffData: 'case-closed' })); } catch {}
        }, 5000);
      }
    } catch (e) {
      console.error('LLM error:', e.message);
      sendText("Sorry, detective... my head's spinning. Say that again?", true);
    } finally {
      session.busy = false;
    }
  });
});
