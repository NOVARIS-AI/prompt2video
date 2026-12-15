FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js local-bridge.js three-studio.html ./
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm","start"]
