# Hướng dẫn Kết nối PostgreSQL Local & Triển khai (Deployment Guide)

Tài liệu này hướng dẫn cách vận hành dự án ở môi trường máy cá nhân (PostgreSQL Local) và cách đưa ứng dụng lên môi trường thực tế (Production) tiện lợi nhất.

---

## 1. Chạy ở Máy Cá Nhân (Local Development với PostgreSQL Local)

### Bước 1: Tạo tệp `.env` và Database `motel_db`
1. Sao chép tệp mẫu [`.env.example`](../../.env.example) thành `.env` ở thư mục gốc:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Tạo database rỗng tên `motel_db` trong PostgreSQL trên máy bạn (qua **pgAdmin 4**, **DBeaver**, hoặc `psql`):
   ```sql
   CREATE DATABASE motel_db ENCODING 'UTF8';
   ```
3. Cập nhật đúng tài khoản/mật khẩu PostgreSQL local của bạn trong `.env`:
   ```env
   DATABASE_URL=postgresql://postgres:<mat_khau_cua_ban>@localhost:5432/motel_db
   ```

### Bước 2: Đồng bộ Schema & Chạy Ứng dụng
```powershell
# Đẩy trực tiếp schema Drizzle vào PostgreSQL local (nhanh khi đang phát triển)
npm run db:push

# Hoặc tạo file SQL migration chính thức & chạy migrate (dùng trước khi commit/deploy)
npm run db:generate
npm run db:migrate

# Mở giao diện quản trị dữ liệu trực quan Drizzle Studio ngay trên trình duyệt
npm run db:studio

# Khởi chạy đồng thời cả Backend Express (:4000) và Frontend Next.js (:3000)
npm run dev
```

---

## 2. Hai Phương Án Deploy Thực Tế Tối Ưu Nhất

Khi dự án hoàn thiện để sử dụng hàng ngày cho khu trọ của bạn (truy cập được từ điện thoại mọi lúc mọi nơi):

### Phương án A (Khuyên dùng — Gọn nhẹ, Chủ động 100%, Chi phí thấp ~100k-150k/tháng)
**Thuê 01 VPS Linux (Ubuntu 24.04, 2GB RAM — Hetzner / Vultr / DigitalOcean / Vietnix) + Docker Compose + Cloudflare Tunnel (hoặc Caddy HTTPS)**

Toàn bộ PostgreSQL, Express API và Next.js Standalone đã được đóng gói sẵn trong [docker-compose.prod.yml](../../docker-compose.prod.yml):
1. Kéo code về VPS, tạo tệp `.env.prod` chứa `POSTGRES_PASSWORD`, `CORS_ORIGIN=https://tro.tenmiencuaban.vn`, `NEXT_PUBLIC_API_BASE_URL=https://api.tenmiencuaban.vn`.
2. Chạy duy nhất 1 lệnh:
   ```bash
   docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
   ```
3. **Sao lưu dữ liệu tự động (Cực kỳ quan trọng với sổ sách tiền phòng)**:
   Đặt cronjob chạy mỗi đêm trên VPS:
   ```bash
   docker exec $(docker ps -qf "name=postgres") pg_dump -U motel motel_db | gzip > backup_$(date +%F).sql.gz
   ```

### Phương án B (Zero-Ops Cloud PaaS — Không cần quản trị server)
- **Frontend (`apps/web`)**: Kết nối GitHub với **Vercel** (chọn Root Directory = `apps/web`, Build Command = `cd ../.. && npm run build --workspace=@motel/shared && npm run build --workspace=@motel/web`).
- **Backend (`apps/api`) + PostgreSQL**: Deploy lên **Railway** hoặc **Render** sử dụng trực tiếp [apps/api/Dockerfile](../../apps/api/Dockerfile) kèm Managed PostgreSQL (hoặc **Neon.tech / Supabase** miễn phí).
