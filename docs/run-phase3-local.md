# Hướng dẫn chạy Local Stack (Phase 1 – Phase 3)

Tài liệu hướng dẫn khởi chạy đầy đủ các thành phần đã migrate tới **Phase 3**:
- **Phase 1**: Docker Infra (`PostgreSQL`, `Redis`, `RabbitMQ`), `discovery-server` (`:8761`), `api-gateway` (`:8090`)
- **Phase 2**: `user-service` (`:5020`, `userdb :5438`)
- **Phase 3**: `course-service` (`:5010`, `coursedb :5437`)
- **Frontend**: Vite + React (`:5173`)

---

## 1. Bảng Port & Thành phần

| Thành phần | Port | Ghi chú |
|---|---|---|
| PostgreSQL (`userdb`) | `5438` | Container `exam-user-db` |
| PostgreSQL (`coursedb`) | `5437` | Container `exam-course-db` |
| Redis | `6380` | Container `exam-redis` |
| RabbitMQ | `5672` / `15672` | Container `exam-rabbitmq` (UI `:15672`, user/pass `exam`/`exam`) |
| `discovery-server` | `8761` | Eureka Dashboard |
| `user-service` | `5020` | Auth, JWKS (`/api/auth/jwks`), RBAC, Users, Trainees |
| `course-service` | `5010` | Course, Program, Class, Enrollment, Calendar, Attendance, Marks |
| `api-gateway` | `8090` | Entry point duy nhất cho Frontend |
| `frontend` | `5173` | Vite Dev Server |

---

## 2. Chạy nhanh bằng Docker Compose (Khuyên dùng khi ít sửa code BE)

Chạy 1 lệnh để bật toàn bộ hạ tầng + `discovery-server`, `user-service`, `course-service`, `api-gateway` trong Docker:

```powershell
# Lần đầu (hoặc sau khi sửa code Java) thêm -Build:
.\scripts\start-phase3.ps1 -Docker -Build

# Các lần sau (khởi động lại cực nhanh):
.\scripts\start-phase3.ps1 -Docker
```

Hoặc chạy trực tiếp `docker compose`:

```powershell
docker compose --env-file backend/services/docker/exam.env -f backend/services/docker/exam-dev.yml --profile phase3 up -d
```

Dừng toàn bộ container Phase 3:

```powershell
docker compose --env-file backend/services/docker/exam.env -f backend/services/docker/exam-dev.yml --profile phase3 down
```

---

## 3. Chạy nhanh bằng Script local (không đóng gói Docker BE)

Mở PowerShell tại thư mục gốc repo `d:\VS Studio\EduTech-AI-Platform` và chạy:

```powershell
.\scripts\start-phase3.ps1
```

Script sẽ tự động:
1. Chạy `.\scripts\start-infra.ps1` để bật Docker Compose (`exam-dev.yml`).
2. Mở lần lượt từng cửa sổ PowerShell riêng và đợi health check theo đúng thứ tự phụ thuộc:
   `discovery-server (:8761)` -> `user-service (:5020)` -> `course-service (:5010)` -> `api-gateway (:8090)` -> `frontend (:5173)`.

### Tùy chọn thêm
- Chỉ chạy Backend (không mở Frontend):
  ```powershell
  .\scripts\start-phase3.ps1 -SkipFrontend
  ```
- Bỏ qua bước bật Docker nếu container đã chạy sẵn:
  ```powershell
  .\scripts\start-phase3.ps1 -SkipInfra
  ```

---

## 3. Chạy thủ công từng Terminal (khi cần debug)

Mở từng terminal PowerShell riêng theo đúng thứ tự:

1. **Docker Infra**:
   ```powershell
   .\scripts\start-infra.ps1
   ```
2. **Discovery Server (`:8761`)**:
   ```powershell
   Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\discovery-server"
   .\mvnw.cmd spring-boot:run
   ```
3. **User Service (`:5020`)** *(phải chạy trước hoặc có mặt để `course-service` và `api-gateway` verify JWT qua JWKS)*:
   ```powershell
   Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\user-service"
   .\mvnw.cmd spring-boot:run
   ```
4. **Course Service (`:5010`)**:
   ```powershell
   Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\course-service"
   .\mvnw.cmd spring-boot:run
   ```
5. **API Gateway (`:8090`)**:
   ```powershell
   Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\api-gateway"
   .\mvnw.cmd spring-boot:run
   ```
6. **Frontend (`:5173`)**:
   ```powershell
   npm --prefix frontend run dev
   ```

---

## 4. Kiểm tra sau khi khởi động

- **Eureka Dashboard**: `http://localhost:8761` -> kiểm tra `USER-SERVICE`, `COURSE-SERVICE`, `API-GATEWAY` đều `UP`.
- **Health / Readiness check**:
  - `discovery-server`: `http://localhost:8761/actuator/health`
  - `user-service`: `http://localhost:5020/api/auth/jwks` *(lưu ý: `/actuator/health` của `user-service` có thể trả `503` nếu chưa cấu hình SMTP mail server local, nhưng service và JWKS vẫn hoạt động bình thường)*
  - `course-service`: `http://localhost:5010/actuator/health`
  - `api-gateway`: `http://localhost:8090/v3/api-docs` *(gateway không bật `actuator`)*
- **Swagger UI**:
  - Gateway (tổng hợp): `http://localhost:8090/swagger-ui.html`
  - Trực tiếp từng service: `http://localhost:5020/swagger-ui.html`, `http://localhost:5010/swagger-ui.html`
- **Frontend**: `http://localhost:5173`

> **Lưu ý về HTTP 401 khi bấm link trên Eureka**:  
> Link mặc định trên Eureka trỏ vào `/actuator/info`, trong khi `SecurityConfig` của `user-service` và `course-service` chỉ mở public `/actuator/health`, `/swagger-ui.html`, `/v3/api-docs/**`. Vì vậy mở `/actuator/info` trực tiếp trên trình duyệt không kèm JWT sẽ trả `401` — hãy dùng `/actuator/health` hoặc `/swagger-ui.html` để kiểm tra.

---

## 5. Chạy Test & Verify

```powershell
# Discovery Server
Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\discovery-server"; .\mvnw.cmd test

# API Gateway
Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\api-gateway"; .\mvnw.cmd test

# User Service
Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\user-service"; .\mvnw.cmd test

# Course Service
Set-Location "d:\VS Studio\EduTech-AI-Platform\backend\services\course-service"; .\mvnw.cmd test
```
