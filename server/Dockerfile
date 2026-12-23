FROM node:20-alpine
# Prisma needs OpenSSL on Alpine
RUN apk add --no-cache openssl
WORKDIR /app
# The schema must be present before npm ci, because the postinstall script runs "prisma generate"
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx tsc --outDir dist
EXPOSE 5000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
