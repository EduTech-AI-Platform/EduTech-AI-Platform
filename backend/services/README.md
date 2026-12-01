# Microservices starter

Đây là vùng backend microservice độc lập của project `Microservice2026`. Các
service có thể chạy độc lập và giao tiếp qua HTTP, Eureka và RabbitMQ.

## Bản đồ service

| Service | Port | Trách nhiệm | Database |
|---|---:|---|---|
| `discovery-server` | 8761 | Service registry (Eureka) | - |
| `api-gateway` | 8090 | Entry point, JWT, routing, CORS | - |
| `assessment-service` | 5000 | Assessment, question bank, rubric, invitation | `assessmentdb` |
| `attempt-service/attempt-service` | 7001 | Exam attempt, monitoring, anomaly | `attemptdb` |
| `grading-service` | 5002 | Chấm điểm và answer review | `gradingdb` |
| `notification-service` | 5001 | Email bất đồng bộ qua RabbitMQ | `notificationdb` |
| `course-service` | 5010 | Course, training program, class, enrollment | `coursedb` |
| `user-service` | 5020 | User profile, role, permission, department | `userdb` |
| `reporting-service` | 5030 | Báo cáo và read-model tổng hợp | - |

Nguyên tắc: mỗi service sở hữu database/schema của mình; service khác chỉ gọi
API hoặc nhận event, không truy cập trực tiếp bảng của nhau.

## Chạy local

1. Tạo file môi trường:

   ```powershell
   Copy-Item .\docker\exam.env.example .\docker\exam.env
   ```

2. Khởi động hạ tầng:

   ```powershell
   docker compose --env-file .\docker\exam.env -f .\docker\exam-dev.yml up -d
   ```

   Hạ tầng gồm PostgreSQL với database riêng cho từng service, Redis và RabbitMQ.
   RabbitMQ management: http://localhost:15672 (user/password trong `exam.env`).

3. Chạy service theo thứ tự, mỗi service một terminal:

   ```powershell
   .\discovery-server\mvnw.cmd spring-boot:run
   .\assessment-service\mvnw.cmd spring-boot:run
   .\attempt-service\attempt-service\mvnw.cmd -Dspring-boot.run.profiles=local spring-boot:run
   .\grading-service\mvnw.cmd spring-boot:run
   .\notification-service\mvnw.cmd spring-boot:run
   .\api-gateway\mvnw.cmd spring-boot:run
   ```

   Ba service mới chưa có Maven Wrapper riêng; chạy bằng Maven cài sẵn trong
   máy hoặc copy wrapper từ một service hiện có:

   ```powershell
   mvn -f .\course-service\pom.xml spring-boot:run
   mvn -f .\user-service\pom.xml spring-boot:run
   mvn -f .\reporting-service\pom.xml spring-boot:run
   ```

   Khuyến nghị đặt biến môi trường từ `docker/exam.env` trong terminal trước khi
   chạy các app. Các file `application-example.properties` là template cấu hình,
   không chứa secret thật.

## Lộ trình tách monolith

Tách theo bounded context thay vì tách theo package nhỏ:

1. Đưa notification ra trước (đã có event contract với RabbitMQ).
2. Tách assessment và attempt, cấp database riêng và API contract ổn định.
3. Tách grading; dùng event/outbox cho kết quả chấm.
4. Sau cùng tách user/auth từ monolith thành identity service; gateway vẫn giữ
   vai trò entry point trong giai đoạn chuyển tiếp.

`course-service` và `user-service` hiện là skeleton có CRUD cơ bản để bắt đầu
migration. Hãy chuyển từng aggregate và test từ monolith sang service tương ứng;
không copy toàn bộ package dùng chung hoặc dùng chung database giữa các service.

## Kiểm tra nhanh

- Eureka: http://localhost:8761
- Gateway Swagger: http://localhost:8090/swagger-ui.html
- Mỗi service có health endpoint tại `/actuator/health` khi actuator được bật.

Không commit `docker/exam.env`; file này đã được ignore. Dùng secret manager khi
deploy production.
