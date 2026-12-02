# The Suspect — Voice-First NPC

**Call this number. He's lying about where he was last night. Find the lie.**

A Track 2 entry for the [Twilio Voice AI Hackathon](https://twilio.devpost.com) (deadline 25 Jan 2027).
You play a detective interrogating Eddie Voss, the night cleaner at a gallery where a painting vanished.
His story has three false details. Corner him with evidence and he cracks.

Built on Twilio Conversation Relay (speech in/out) + Google Gemini (character brain).
Design notes: see [CHARACTER.md](CHARACTER.md).

## Run it locally

```bash
npm install
cp .env.example .env   # put your Gemini API key in .env
npm start
```

Expose it so Twilio can reach it:

```bash
ngrok http 8080
```

## Twilio setup

1. Create a Twilio account, then request the hackathon **$25 promo code** (registered entrants, by 22 Jan 2027) and upgrade — Conversation Relay does not work on trial accounts.
2. Buy a voice-capable phone number.
3. On the number, set the Voice webhook to `https://<your-host>/twiml` (POST).
4. Call the number. Interrogate Eddie.

## For judging (4–16 Feb 2027)

Deploy to a public host (Render / Railway / Fly) instead of ngrok, keep the
Twilio balance topped up, and test the number from another country — judges
call cold, with no context.

## Licence

MIT
