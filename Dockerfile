# Service image building

FROM node:26-alpine

WORKDIR /app


# Copy dependency manifests first for better layer caching
COPY package.json package-lock.json ./


#Enable npm through corepack

RUN npm install -g corepack

# Enable npm through Corepack
RUN corepack enable npm

# Install dependencies
RUN npm ci

# Copy TypeScript configuration and application source
COPY tsconfig.json ./
COPY src ./src
COPY tests ./tests

EXPOSE 3000

CMD ["npm", "run", "dev"]
