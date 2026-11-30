# Saltline

A WebGL game (three.js r180) captured from the Claude artifact shared at
https://claude.ai/artifact/BGY1SztrAYcJQHSsnHHGmp

## Layout

- `index.html` — the complete, self-contained artifact. The game code and a
  full three.js r180 bundle (~1.39 MB inline script) are embedded directly in
  the page. Open it in any WebGL-capable browser to play.

## Notes

- Only external dependency: Google Fonts (Big Shoulders Display, IBM Plex
  Mono, Barlow Condensed). The game runs fine offline with fallback fonts.
- Captured 2026-11-30 by extracting the artifact's `legacy-v8` base64 payload
  from the rendered artifact page; the document was not modified.
