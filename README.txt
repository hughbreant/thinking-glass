NUBS v0.1 — Normal Users Bridge-Switch
=======================================

Run:
    python nubs.py          (or: py nubs.py)
A browser opens at http://localhost:8787

Needs:
- Python 3.10+
- Ollama running (default http://localhost:11434). The model is
  auto-picked from what's installed, or set "model" in config.json.

Files:
- nubs.py       stdlib backend: serves the UI, talks to Ollama, holds state
- index.html    the Glass (one pane, one control)
- style.css     the look: "a lit room seen through frosted glass at night"
- app.js        the loop: name -> presence -> press -> corridor -> cross -> thin
- config.json   model / url / port / corridor length / press duration
- data/         presences.json — the Presences and their memory (plain JSON)

The loop:
1. name it            tell the glass what is behind it
2. the Presence forms it reflects what you said, faithfully, first person
3. hold to press      3 full seconds — the hand that presses
4. the corridor       20 minutes; ask once: "where is the crack?"
5. cross              one smallest real act, in reality; the app goes dark
6. the glass thins    return, confirm the act; thick -> thinning -> thin

Design law (from NUBS App Concept.md):
- AI is not the will. AI is the handrail.
- No motivation, no guilt, no streaks, no notifications.
  The glass never re-thickens with neglect.
- The Presence knows where the crack is. Reality does the pressing.
- Door-three duty: if three corridors pass without a confirmed act,
  the app says one gentle sentence, once, and never nags again.
