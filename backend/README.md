# Backend

Backend được tổ chức theo mô hình mỗi service là một ứng dụng Spring Boot độc
lập. Các service nằm trong thư mục `services/`; không dùng chung entity hoặc
repository giữa các service.

Thứ tự khởi động khuyến nghị:

1. `discovery-server`
2. `course-service`, `user-service`, `assessment-service`, `attempt-service`,
   `grading-service`, `notification-service`, `reporting-service`
3. `api-gateway`

Chi tiết endpoint và database xem tại `services/README.md`.
