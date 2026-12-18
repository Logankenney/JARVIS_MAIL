# Jarvis Mail for Windows

**JM-015 · Rev 0 · 2026-12-18 · Class: internal**

One file, `JarvisMail.exe`. It is the same Jarvis Mail as the web version, with its own window, running only on your PC.

## Get it

Every push to `main` builds it: GitHub, Actions, the latest **CI** run, artifact **JarvisMail-windows**. Or build it yourself with `npm run build:desktop` (Node 22 or later; works on Windows, and on Linux or macOS, where the official `node.exe` is downloaded and its SHA-256 checked).

## Use it

- **Run:** double-click `JarvisMail.exe`. Nothing is installed.
- **Install:** double-click `Install.cmd`. It copies the app to `%LOCALAPPDATA%\Programs\JarvisMail` and adds Desktop and Start menu shortcuts. No admin rights.
- **Add accounts:** the **Settings** button on the left. Type the address; Gmail, Microsoft, iCloud and Yahoo are recognised, and a company domain gets boxes for its IMAP and SMTP servers. Rename, recolour or remove accounts in the same place, and unblock anything locked out.
- **Remove:** `Uninstall.cmd`. It asks before deleting your data.

## How it is protected

| Risk | What the app does |
|---|---|
| Another device on the network reads the inbox | Listens on `127.0.0.1` only. Nothing is reachable from outside the PC |
| Another program or user on the PC calls the API | A new 256-bit key at every start, held in memory only. Every request needs it |
| The key leaks through the command line or history | The window is given a one-use code that expires in 60 seconds and swaps it for the key. The code is wiped from the address at once |
| A web page points a name at 127.0.0.1 to reach the app | Requests under any other host name, or from any other site, are refused |
| A hostile email runs script | Mail is shown as text only, under a strict content security policy. Held mail has links off and attachments closed |
| The owner's browser extensions or cookies mix with mail | The window uses its own profile in `%LOCALAPPDATA%\JarvisMail\window` |
| A tampered download | `SHA256.txt` ships beside the file: `certutil -hashfile JarvisMail.exe SHA256` |

## Known limits (Rev 0)

- **Not code-signed.** Windows SmartScreen shows "Windows protected your PC" on first start: More info, Run anyway. Signing needs a code-signing certificate in the owner's name (D-035).
- **Sample mail only.** Accounts you add are saved and logged; live Gmail, Microsoft and IMAP connections are phase 2.
- Needs Microsoft Edge or Chrome for its window. Without either it opens in the default browser.
- Data at rest is protected by your Windows sign-in and disk encryption (turn on BitLocker). App-level encryption of the data folder is on the roadmap.

## Files

`src/desktop.js` (launcher) · `scripts/build-desktop.mjs` (build) · `desktop/` (install files, icon) · CI job `windows-app` builds it on Windows and runs `JarvisMail.exe --selftest`.
