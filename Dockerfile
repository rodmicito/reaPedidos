FROM node:22-slim

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY server/package*.json ./server/
RUN cd server && npm install --omit=dev

COPY server/ ./server/
COPY dist/ ./dist/

RUN mkdir -p /app/server/data

ENV PORT=8092
EXPOSE 8092

CMD ["node", "server/server.js"]
