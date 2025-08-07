FROM node:10.16.1
COPY . /app
WORKDIR /app
RUN rm .env.local
EXPOSE 8081
RUN npm install
CMD ["npm", "start", "src/app.ts"]