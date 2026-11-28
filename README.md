# Browser Games

Single-file games that run in any browser. Open the HTML file directly; there's no build step or server.

## Tic-Tac-Toe (`index.html`)

- Play against the computer (Easy or Unbeatable minimax AI) or a friend on the same device
- Running score with draws; the starting player alternates each round
- Keyboard play: keys 1–9 in numpad layout, `N` for a new round
- Light and dark themes follow your system setting

## Ludo (`ludo.html`)

- 2–4 players; each seat (Red, Green, Yellow, Blue) can be a human, the computer, or empty
- Classic rules: roll a 6 to leave the yard, a 6, capture or token reaching home earns another roll,
  three 6s in a row forfeits the turn, start squares and stars are safe, exact roll needed to finish
- Tokens step square by square; stacked tokens fan out on shared squares
- Keyboard: Space rolls, Tab cycles through playable tokens, Enter moves one

## Absensi Lapangan (`absensi.html`)

Check-in / check-out app for field marketing and admin staff (Indonesian UI).

- Check-in per visit: client/location, purpose, note, selfie/proof photo (stamped with time and coordinates) and GPS position
- Check-out with visit result; flags visits where check-out is more than 300 m from check-in
- Optional WhatsApp report to the supervisor on every check-in/out, plus a period recap
- History with period filter and client search; CSV export (semicolon-separated, opens directly in Excel)
- Optional Google Sheet sync through an Apps Script web app (`apps-script/`): one row per visit, photos saved to Drive,
  offline queue with automatic retry. The app can be served by the Apps Script web app itself
  (add `absensi.html` as an HTML file named `index`), so staff only need the `/exec` link.
  Setup guide (Indonesian): [`apps-script/README.md`](apps-script/README.md)
- JSON backup/restore; data is kept in the browser on the device
- GPS and camera need HTTPS (e.g. GitHub Pages) or opening the file locally
