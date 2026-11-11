FROM node:20-alpine

# Thư mục làm việc
WORKDIR /app

# Cài đặt các thư viện cần thiết trước để tận dụng Docker layer cache
COPY package*.json ./
RUN npm ci --omit=dev

# Sao chép toàn bộ mã nguồn ứng dụng
COPY . .

# Thiết lập biến môi trường mặc định
ENV NODE_ENV=production
ENV PORT=5000

# Mở cổng 5000
EXPOSE 5000

# Khởi chạy ứng dụng
CMD ["npm", "start"]

