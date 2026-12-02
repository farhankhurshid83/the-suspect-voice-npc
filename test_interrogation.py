#!/usr/bin/env python3
"""Text-mode interrogation test for "The Suspect".

Simulates a detective call against the real Gemini API (through the
custom.google-ai-studio connector helper) using the exact system prompts
and pressure/stage logic from prompt.js. Proves the character brain works
before any Twilio setup exists.
"""
import json
import subprocess
import sys
import tempfile
import os

PROJECT = os.path.dirname(os.path.abspath(__file__))
HELPER = os.path.expanduser("~/workspace/custom-connectors/custom.google-ai-studio/bin/gemini_api.py")
MODEL = sys.argv[1] if len(sys.argv) > 1 else "gemini-flash-latest"

KEYWORDS = [
    'alarm', 'rain', 'raining', 'wet', 'keycard', 'key card', 'back door',
    'ten fifteen', '10:15', 'game', 'match', 'lying', 'lie', 'truth',
    'painting', 'storage', 'closet', 'phone', 'camera', 'footage',
]

def stage_for(pressure, seen):
    if 'keycard' in seen and 'alarm' in seen:
        return 3
    if pressure >= 6:
        return 3
    if pressure >= 4:
        return 2
    if pressure >= 2:
        return 1
    return 0

def dump_prompts(tmp):
    """Get buildSystemPrompt(stage) for stages 0-3 straight from prompt.js."""
    js = (
        "const p=require('./prompt.js');"
        "for (let s=0;s<4;s++) require('fs').writeFileSync(process.argv[1]+'/stage'+s+'.txt', p.buildSystemPrompt(s));"
    )
    subprocess.run(["node", "-e", js, tmp], cwd=PROJECT, check=True)

def ask(stage_file, history, tmp):
    inp = os.path.join(tmp, "contents.json")
    with open(inp, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False)
    out = subprocess.run(
        ["python3", HELPER, "chat", "--model", MODEL, "--input", inp,
         "--system", stage_file, "--temperature", "0.9", "--max-tokens", "120"],
        capture_output=True, text=True, timeout=180,
    )
    if out.returncode != 0:
        print(f"HELPER FAILED:\n{out.stderr[:800]}", file=sys.stderr)
        sys.exit(1)
    return json.loads(out.stdout)["text"].strip()

DETECTIVE = [
    "Eddie, where were you last night between nine and eleven?",
    "Walk me through your evening. What did you do after your shift?",
    "You said you watched the game. Which game was that?",
    "There was no game on last night, Eddie. Tell me the truth.",
    "Your shoes were wet when we picked you up. Why?",
    "It didn't rain last night. Not a drop.",
    "The gallery alarm went off at ten fifteen. You told the other officer you heard it. From two miles away?",
    "And the back door log shows a cleaner's keycard used at ten fifteen.",
]

def main():
    with tempfile.TemporaryDirectory() as tmp:
        dump_prompts(tmp)
        history = []
        seen = set()
        pressure = 0
        print(f"=== INTERROGATION TEST (model: {MODEL}) ===\n")
        for line in DETECTIVE:
            low = line.lower()
            for kw in KEYWORDS:
                if kw in low and kw not in seen:
                    seen.add(kw)
                    pressure += 1
            stage = stage_for(pressure, seen)
            history.append({"role": "user", "parts": [{"text": line}]})
            reply = ask(os.path.join(tmp, f"stage{stage}.txt"), history, tmp)
            history.append({"role": "model", "parts": [{"text": reply}]})
            print(f"DETECTIVE: {line}")
            print(f"EDDIE [stage {stage}, pressure {pressure}]: {reply}\n")
        print("=== END ===")

if __name__ == "__main__":
    main()
