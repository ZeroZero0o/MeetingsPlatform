FROM node:20-alpine

WORKDIR /app

# Манифесты — для кэширования слоя зависимостей.
COPY package*.json ./

# Устанавливаем только production-зависимости (без nodemon).
RUN npm ci --omit=dev

# Исходники, модели и скрипт заполнения демо-данными.
COPY . .

# Скрипт запуска: дожидается MongoDB, заполняет демо-данные, стартует сервер.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint
RUN chmod +x /usr/local/bin/docker-entrypoint

EXPOSE 3000

ENTRYPOINT ["docker-entrypoint"]
CMD ["node", "src/server.js"]
