FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/client ./dist/client
COPY dist/server.cjs ./dist/server.cjs
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "dist/server.cjs"]
