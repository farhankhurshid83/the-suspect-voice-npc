# Devpost Submission Draft — The Suspect

## Project name
The Suspect — Interrogate Eddie Voss

## Tagline
A voice-first interrogation game: call the number, question the suspect, catch the lie.

## What it does
The Suspect is a live phone-call game. When you call the number, you become a detective interrogating Eddie Voss, the night cleaner at the Halden Gallery, about a stolen painting ("The Blue Hour") that vanished between 9 and 11 pm. Eddie swears he was home all night — but one detail in his story doesn't fit. Your job is to find it.

Eddie is a real character, not a script. He has a cover story, a secret truth, and three specific slips hidden in his account. As you press on the right details, he moves through four pressure stages — calm, defensive, nervous, cracking — until he confesses and reveals where the painting is. The painting never left the building.

## How we built it
- **Twilio Conversation Relay** handles the live call: speech-to-text, text-to-speech, turn-taking, and barge-in (you can interrupt Eddie mid-sentence, like a real interrogation).
- A small **Node.js server** (Express + WebSocket) receives each transcribed caller turn, scores it against the case facts (keyword-based pressure system), picks Eddie's current pressure stage, and streams the reply back token-by-token so Eddie starts speaking fast.
- **Google Gemini** (gemini-3.5-flash-lite) plays Eddie, driven by a carefully designed character prompt: his cover story, the real truth, the three slips, and stage-specific behavior notes (e.g. at "nervous" he lets one slip escape but never confesses early).
- Conversation memory is kept per call, so Eddie stays consistent — and stays caught — across the whole interrogation.

## Challenges we ran into
- **Consistency vs. confession pacing:** Eddie must neither confess too early nor stonewall forever. We solved it with a pressure score: only questions touching the real case facts raise pressure, and certain combinations (the keycard log + the alarm) crack him immediately.
- **Latency:** a voice NPC dies if it pauses. We stream tokens from the model straight into Conversation Relay and cap replies at 1–3 sentences, keeping responses snappy and natural.
- **Staying in character:** the prompt forbids breaking character, narrating actions, or answering as an AI — Eddie reacts to accusations, kindness, and confusion like a person under questioning.

## Accomplishments that we're proud of
- A complete, winnable game loop on a real phone call: premise in 15 seconds, a genuine "gotcha" moment, and a payoff confession.
- Eddie's slips are discoverable through natural conversation — no menu, no commands, just talking.
- The whole character brain was validated end-to-end before the first live call.

## What we learned
Voice-first characters live or die on pacing and memory. Short replies, fast first tokens, and a character who remembers what he said three turns ago matter more than raw model size.

## What's next
- More suspects and cases (a rotating case file per week).
- A "good cop / bad cop" mode where tone of voice changes how fast Eddie cracks.
- Post-call case report: how many questions it took you, and which slip you found first.

## Built with
Twilio Conversation Relay, Node.js, Express, WebSocket (ws), Google Gemini API

---

# Demo Video Script (under 3 minutes, real call)

**0:00–0:15 — Hook (on camera or voiceover):**
"This is Eddie Voss. He says he was home all night. He's lying. I'm going to prove it — with one phone call."

**0:15–0:30 — Dial the number on screen.** The welcome greeting plays: the case brief.

**0:30–1:15 — Calm interrogation.** Ask where he was, what he did after his shift. Eddie gives the cover story (home, watched the game, slept). Ask which game — he fumbles ("uh, the basketball game...").

**1:15–2:00 — Pressure.** "There was no game on last night, Eddie." Then the wet shoes. "It didn't rain." Eddie gets defensive, invents excuses — show the character reacting.

**2:00–2:40 — The crack.** "The alarm went off at ten fifteen. You told the other officer you heard it. From two miles away?" → Eddie confesses: he went back for his phone, panicked, hid the painting in the supply closet. "It's still right there in the building."

**2:40–3:00 — Close (voiceover):**
"One call. One lie. One confession. The Suspect — built with Twilio Conversation Relay and Gemini. The number is live. Try to catch him yourself."

Production notes: record a REAL call (screen-record the phone + capture call audio), no feature tour, no slides. Keep it under 3:00. Upload public on YouTube.
