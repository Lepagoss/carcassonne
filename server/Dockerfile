FROM node:24-alpine
WORKDIR /app
COPY server/package*.json server/
RUN --mount=type=secret,id=ca cd server && if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi && npm ci --omit=dev --ignore-scripts --no-audit --fetch-retries=1
COPY src src
COPY data data
COPY game.html index.html ./
COPY server/main.mjs server/
RUN chmod -R a+rX /app
USER node
CMD ["node", "server/main.mjs"]
