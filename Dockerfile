FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js local-bridge.js three-studio.html ./
COPY render-start.sh ./render-start.sh
RUN chmod +x ./render-start.sh
ENV NODE_ENV=production
EXPOSE 10000
CMD ["./render-start.sh"]
