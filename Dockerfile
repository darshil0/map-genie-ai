FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node dist/client ./dist/client
COPY --chown=node:node dist/server.cjs ./dist/server.cjs
EXPOSE 3000
ENV NODE_ENV=production
USER node
CMD ["node", "dist/server.cjs"]
