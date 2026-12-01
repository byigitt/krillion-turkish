FROM oven/bun:1-alpine
WORKDIR /app
COPY src/core ./src/core
COPY src/data ./src/data
COPY server ./server
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER bun
CMD ["bun", "server/index.ts"]
