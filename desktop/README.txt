Jarvis Mail for Windows
=======================

Run it:      double-click JarvisMail.exe. Nothing is installed.
Install it:  double-click Install.cmd. It copies the app into your own profile and adds
             Desktop and Start menu shortcuts. No admin rights are needed.
Remove it:   run Uninstall.cmd from %LOCALAPPDATA%\Programs\JarvisMail.

Add your accounts: open Settings (the gear button on the left) and choose Add account.

First start: this build is not yet code-signed, so Windows SmartScreen may show
"Windows protected your PC". Choose More info, then Run anyway. To be sure the file is
the one that was built, compare it with SHA256.txt:
    certutil -hashfile JarvisMail.exe SHA256

Security
- The app listens on this PC only (127.0.0.1) and makes a new 256-bit key at every start.
- Your mail, settings and document log stay in %LOCALAPPDATA%\JarvisMail.
- It needs Microsoft Edge (already on Windows 10 and 11) or Chrome for its window.

This revision shows sample mail. Live Gmail, Microsoft and company mailboxes arrive in phase 2.
