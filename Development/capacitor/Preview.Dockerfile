FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install --ignore-scripts --omit=dev ws@8 && mkdir data && chown node data
COPY qr ./qr
COPY pearl/web ./public
COPY server.mjs capacitor/preview.mjs ./
COPY capacitor/profiles.js ./
RUN printf '\n;\n' >> public/app.js && cat profiles.js >> public/app.js
USER node
CMD ["node","server.mjs","--local-preview"]
