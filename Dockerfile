# Jarvis Mail · small, non-root image. No npm packages are installed: the app has no dependencies.
FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 DATA_DIR=/data DEMO=0
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY data ./data
RUN addgroup -S jm && adduser -S jm -G jm && mkdir -p /data && chown jm:jm /data && chmod 700 /data
USER jm
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "src/server.js"]
