# Deploy

Controlled document **JM-013** · Rev 0

## Local
`npm start` then open http://127.0.0.1:8787 (demo mailboxes). `DEMO=0` for an empty start.

## Docker
```bash
docker build -t jarvis-mail .
docker run -d -p 127.0.0.1:8787:8787 -v jm-data:/data -e JARVIS_MAIL_TOKEN=<32+ random chars> jarvis-mail
```
Put HTTPS in front (Caddy, Cloudflare Tunnel or Tailscale). The image runs as a non-root user and has a health check.

## Render
`render.yaml` is a Blueprint: a Docker web service with a 1 GB disk at /data, a generated token, auto-deploy off. Create it from
the Render dashboard (New > Blueprint) and review the plan first.

## Inside Jarvis
Run it on jarvismain behind the Jarvis tunnel, set `JARVIS_WEBHOOK_URL` and `JARVIS_WEBHOOK_SECRET` to Jarvis Main's alert
endpoint, and let Jarvis pull `/api/doclog` on its records schedule (DOCUMENT_CONTROL.md section 3).

## Environment
See `.env.example`. Never commit `.env`.
