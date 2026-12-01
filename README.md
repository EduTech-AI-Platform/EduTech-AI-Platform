# Microservice2026

Starter project dùng cho môn học/lab Microservices. Project gồm một frontend
React, nhiều backend service Spring Boot, API Gateway, Eureka Service Discovery,
PostgreSQL tách database, Redis và RabbitMQ.

## Cấu trúc

```text
Microservice2026/
├── backend/
│   ├── services/
│   │   ├── api-gateway/
│   │   ├── discovery-server/
│   │   ├── user-service/
│   │   ├── course-service/
│   │   ├── assessment-service/
│   │   ├── attempt-service/attempt-service/
│   │   ├── grading-service/
│   │   ├── notification-service/
│   │   ├── reporting-service/
│   │   └── docker/
│   └── README.md
├── frontend/
├── docs/
├── scripts/
└── README.md
```

## Yêu cầu

- Java 21
- Maven 3.9+ hoặc Maven Wrapper của các service đã có
- Node.js 20+ và npm
- Docker Desktop

## Khởi động nhanh

### 1. Khởi động hạ tầng

```powershell
Copy-Item .\backend\services\docker\exam.env.example .\backend\services\docker\exam.env
docker compose --env-file .\backend\services\docker\exam.env -f .\backend\services\docker\exam-dev.yml up -d
```

Hoặc chạy script:

```powershell
.\scripts\start-infra.ps1
```

### 2. Chạy backend

Chạy Eureka trước, sau đó chạy các service còn lại trong các terminal riêng.

```powershell
cd backend\services\discovery-server
.\mvnw.cmd spring-boot:run
```

Với `course-service`, `user-service`, `reporting-service` dùng Maven cài sẵn:

```powershell
mvn -f backend\services\course-service\pom.xml spring-boot:run
mvn -f backend\services\user-service\pom.xml spring-boot:run
mvn -f backend\services\reporting-service\pom.xml spring-boot:run
```

### 3. Chạy frontend

```powershell
cd frontend
Copy-Item .\frontend.env.example .\.env
npm install
npm run dev
```

Frontend mặc định chạy tại http://localhost:5173. Gateway chạy tại
http://localhost:8090.

## Các cổng chính

| Thành phần | Port |
|---|---:|
| Frontend | 5173 |
| API Gateway | 8090 |
| Eureka | 8761 |
| Assessment | 5000 |
| Notification | 5001 |
| Grading | 5002 |
| Attempt | 7001 |
| Course | 5010 |
| User | 5020 |
| Reporting | 5030 |
| RabbitMQ management | 15672 |

## Quy tắc dành cho sinh viên

- Frontend chỉ gọi API qua Gateway, không gọi trực tiếp database.
- Mỗi service sở hữu database riêng.
- Giao tiếp đồng bộ dùng REST; tác vụ bất đồng bộ dùng RabbitMQ.
- Không commit file `.env`, password, private key hoặc thư mục build.
- Mỗi service cần có README, test và API contract của riêng mình.

Xem thêm [docs/architecture.md](docs/architecture.md) và
[backend/services/README.md](backend/services/README.md).
