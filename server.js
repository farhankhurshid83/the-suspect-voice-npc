// The Suspect — Twilio Conversation Relay server.
// Twilio handles speech-to-text + text-to-speech on the call; this server
// receives the caller's words as text, asks Gemini to reply in character
// (Eddie Voss), and streams the reply back for Twilio to speak.
require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const { GoogleGenAI } = require('@google/genai');
const { buildSystemPrompt, WELCOME_GREETING, PRESSURE_KEYWORDS, stageFor } = require('./prompt');

const PORT = process.env.PORT || 8080;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
if (!process.env.GEMINI_API_KEY) {
  console.error('WARNING: GEMINI_API_KEY is not set — Eddie will only speak his fallback line. Set it in the host env (Render: Environment tab).');
}
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const app = express();
app.use(express.urlencoded({ extended: false }));

app.get('/', (req, res) => res.send('The Suspect is listening.'));

// Twilio hits this when the number is called; we hand the call to Conversation Relay.
// Accept both POST (Twilio default) and GET so the webhook works either way.
const twimlHandler = (req, res) => {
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
};
app.post('/twiml', twimlHandler);
app.get('/twiml', twimlHandler);

const server = app.listen(PORT, () => console.log(`Listening on :${PORT}`));
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const session = {
    history: [],          // Gemini chat history for this call
    pressure: 0,          // how cornered Eddie feels
    seenKeywords: new Set(),
    confessed: false,
    busy: false,          // one reply at a time
  };

  const sendText = (token, last) => ws.send(JSON.stringify({ type: 'text', token, last }));

  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'setup') { console.log('Call started:', msg.callSid); return; }
    // Caller barged in: Twilio already stopped the TTS; nothing to flush here.
    if (msg.type === 'interrupt') return;
    if (msg.type !== 'prompt' || !msg.voicePrompt) return;
    if (session.busy) return;
    session.busy = true;

    const callerText = msg.voicePrompt.trim();

    // Pressure tracking: each new evidence keyword tightens the screws.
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
          maxOutputTokens: 120, // short replies = snappy phone call
        },
      });
      let full = '';
      for await (const chunk of stream) {
        const t = chunk.text || '';
        if (t) { full += t; sendText(t, false); }
      }
      // Empty reply (e.g. token budget eaten by model thinking): never leave
      // the caller in silence — use the in-character fallback instead.
      if (!full.trim()) sendText("Sorry, detective... my head's spinning. Say that again?", true);
      else sendText('', true);
      session.history.push({ role: 'model', parts: [{ text: full }] });

      // Confession delivered: give it a beat, then end the call cleanly.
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
