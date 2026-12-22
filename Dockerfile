# Mi Gym: app + servidor en un solo contenedor. Sin dependencias: no hay npm install.
FROM node:24-alpine

ENV NODE_ENV=production \
    TZ=America/Argentina/Buenos_Aires \
    PORT=3000 \
    DATA_DIR=/data

WORKDIR /app

# Qué entra a la imagen lo decide .dockerignore (lista blanca): server/, index.html,
# manifest.webmanifest, sw.js, js/, css/, fonts/, icons/ y media/ (si existe).
COPY . .

# /data es el volumen persistente (en Coolify: Persistent Storage). Dueño: node.
RUN mkdir -p /data && chown node:node /data

USER node
EXPOSE 3000

# Alpine no trae curl: se usa fetch de Node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/server.mjs"]
