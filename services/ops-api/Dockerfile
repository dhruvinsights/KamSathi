FROM node:22-slim

ENV NODE_ENV=production \
    PORT=8080 \
    OPS_DB_PATH=/tmp/kamsathi.db

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY data ./data

USER node

EXPOSE 8080

CMD ["node", "--no-warnings", "src/server.js"]
