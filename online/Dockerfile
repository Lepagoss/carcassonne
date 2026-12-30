FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node data data
COPY --chown=node:node src src
COPY --chown=node:node index.html game.html online.html lobby.html ./
COPY --chown=node:node online/server.mjs online/security.mjs online/accounts.mjs online/gameplay.mjs online/transport.mjs online/telegram-oidc.mjs online/rating.mjs online/metrics.mjs online/
RUN mkdir /rooms && chown node:node /rooms
USER node
ENV HOST=0.0.0.0 PORT=8080 ROOM_DIR=/rooms
EXPOSE 8080
CMD ["node", "online/server.mjs"]
