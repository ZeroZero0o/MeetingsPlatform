FROM node:20-alpine

WORKDIR /app

# Гарантируем установку dev-зависимостей (vite, @vitejs/plugin-react).
ENV NODE_ENV=development

# Обновляем npm (в node:20-alpine npm 10.8.2 имеет баг «Exit handler never called!»).
RUN npm install -g npm@10.9.2

# Манифесты — для кэширования слоя зависимостей.
COPY package*.json ./
RUN npm install

# Исходники клиента (Vite + React).
COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]
