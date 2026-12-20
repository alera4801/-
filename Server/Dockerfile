FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install --omit=dev --ignore-scripts pg@8.16.3 ws@8
COPY qr ./qr
COPY public ./public
COPY server.mjs .
USER node
CMD ["node","server.mjs"]
