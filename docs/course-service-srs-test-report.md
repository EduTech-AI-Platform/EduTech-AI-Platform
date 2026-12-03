# Kết quả kiểm thử course service theo SRS

Ngày kiểm thử: 03/12/2026, Asia/Saigon. Yêu cầu: `../../SRS_LMS_CourseManagement_v2.4.md`, SRS-LMS-CM-001 v2.4, UC-01 đến UC-40.

**Course service chưa đáp ứng đầy đủ SRS.** Tổng cộng 77 ca chạy: 55 PASS, 22 FAIL, 0 ERROR, 0 SKIP. Có 10 nhóm lỗi được tái hiện. Hai ca gốc đều PASS; bộ kiểm thử SRS bổ sung có 75 ca, 53 PASS và 22 FAIL. Số ca PASS không phải tỷ lệ hoàn thành use case.

## Môi trường và cách chạy

Chạy tại `backend/services/course-service`:

```powershell
.\mvnw.cmd test
```

Maven wrapper chạy bằng Java 21.0.5, Spring Boot 4.1.1. Các kiểm thử dùng SpringBootTest, MockMvc, profile `test`, H2 PostgreSQL mode và transaction rollback. Request đi qua MVC, validation, security, service và repository thật. Authentication được đưa vào bằng test support; chưa kiểm chữ ký JWT/JWKS hay gateway. Flyway tắt ở profile test; RabbitMQ và Redis không được kiểm bằng hạ tầng thật. Initializer có thử lookup user-service và bỏ qua seed khi không truy cập được; ca bổ sung tự tạo dữ liệu kiểm thử.

Nguồn kiểm thử: [SrsCourseManagementTests.java](../backend/services/course-service/src/test/java/fa/training/courseservice/SrsCourseManagementTests.java). Kết quả từng ca: [course-service-srs-test-results.json](course-service-srs-test-results.json). Log tại `backend/services/course-service/srs-test.log`; báo cáo Maven tại `target/surefire-reports/`. Log và target được gitignore.

Các ca FAIL giữ nguyên kỳ vọng của SRS để làm regression test khi sửa lỗi. Lệnh Maven hiện kết thúc BUILD FAILURE vì các assertion này, không phải lỗi biên dịch hoặc lỗi khởi động context.

## Lỗi đã tái hiện

| ID | Mức ưu tiên | Yêu cầu | Cách tái hiện và thực tế | Kỳ vọng | Số ca FAIL |
| --- | --- | --- | --- | --- | --- |
| CM-01 | Cao | UC-02, BR-04 | POST `/api/topics` với bộ dữ liệu hợp lệ, `isActive=true`, rồi lần lượt truyền passingScore hoặc retakeScoreCap = -0.1 / 10.1, maxRetakeCount = -1 / 11. Cả 6 request đều HTTP 200. | HTTP 400, không lưu giá trị ngoài khoảng 0..10. | 6 |
| CM-02 | Cao | UC-12/13, BR-14 | Tạo program DRAFT không có topic; PUT `/api/training-programs/{id}` với `status=ACTIVE` và rowVersion đúng. HTTP 200, response ACTIVE và programTopics rỗng. | Từ chối kích hoạt; cần ít nhất một topic và tất cả ACTIVE. | 1 |
| CM-03 | Cao | UC-22, BR-29 | Với enrollment PASSED, FAILED hoặc TRANSFERRED trong lớp ONGOING, PUT `/api/enrollment/{id}` với `status=ACTIVE`. Cả 3 đều HTTP 200. | Từ chối thay đổi trạng thái terminal. PATCH status đã chặn PASSED đúng, nhưng PUT bỏ qua. | 3 |
| CM-04 | Cao | UC-19 | Admin có CLASS_ACTIVITY_READ gọi GET `/api/training-classes/{id}/activities`. HTTP 500, InvalidDataAccessApiUsageException: không tìm thấy thuộc tính `actor` trên ClassActivity. | HTTP 200 với trang dữ liệu, kể cả khi danh sách rỗng. | 1 |
| CM-05 | Cao | UC-40, BR-32 | Trainee đã đăng nhập, không có authority, gọi cả 5 API dashboard: summary, class-analytics, curriculum-analytics, trainee-analytics, alerts-and-upcoming. Tất cả HTTP 200. | HTTP 403 khi không có quyền dashboard. | 5 |
| CM-06 | Cao | UC-25, BR-32 | Trainee 900002 gọi GET `/api/training-classes/by-trainee/900003`; học viên 900003 có enrollment ở lớp khác. HTTP 200, trả lịch sử học viên khác. | HTTP 403 khi không có quyền/phạm vi phù hợp. | 1 |
| CM-07 | Trung bình | UC-40 | Tạo một attendance PRESENT ở brand A; gọi summary lọc brand B hoàn toàn không có lớp. totalClasses = 0 nhưng attendanceRate = 100. | attendanceRate không lấy bản ghi của brand A; bộ dữ liệu rỗng có giá trị 0 theo quy ước hiện tại của service. | 1 |
| CM-08 | Cao | UC-25 | GET `/api/me/enrollments`. HTTP 500; NoResourceFoundException, không có controller mapping. | Có API danh sách enrollment cá nhân theo SRS. | 1 |
| CM-09 | Cao | UC-35, BR-36..40 | PUT `/api/classes/{classId}/topics/{topicId}/marks/lock` và `/unlock` với Admin, lớp ONGOING và class-topic tồn tại. Cả hai HTTP 500; không có mapping. | Có thao tác khóa/mở khóa và trạng thái markLocked/lockedAt/lockedBy. | 2 |
| CM-10 | Cao | UC-36, BR-37 | Trainee có enrollment ACTIVE và class-topic tồn tại gọi GET `/api/me/marks/{classId}/topics/{topicId}`. HTTP 500; không có mapping. | HTTP 200, published=false và không tiết lộ điểm chưa công bố. | 1 |

Vị trí mã liên quan, tính từ `backend/services/course-service/src/main/java/fa/training/courseservice/`:

- CM-01: `course_manager/services/topic/TopicServiceImpl.java:298` không kiểm khoảng điểm khi create; update có kiểm tại dòng 349 trở đi.
- CM-02: `course_manager/services/training_program/TrainingProgramServiceImpl.java`, beforeUpdate gán status nhưng không gọi validateTopicsForActiveProgram.
- CM-03: `course_manager/services/enrollment/EnrollmentServiceImpl.java:133`, beforeUpdate không kiểm trạng thái terminal trước khi mapper cập nhật.
- CM-04: `course_manager/repositories/ClassActivityRepository.java:12`, EntityGraph vẫn dùng `actor` trong khi entity chỉ còn actorId và actorDisplayName. Có cùng cấu hình ở nhiều method repository.
- CM-05: `course_manager/controllers/CourseDashboardController.java` và service không kiểm authority; SecurityRequirement chỉ mô tả OpenAPI.
- CM-06: `course_manager/controllers/TrainingClassController.java:148` và `services/training_class/TrainingClassServiceImpl.java:785` không kiểm quyền hay chủ thể trước khi đọc lịch sử.
- CM-07: `course_manager/services/dashboard/CourseDashboardServiceImpl.java:85`, tính attendance bằng findAll không áp dụng bộ lọc.
- CM-08..10: rà toàn bộ src không có các mapping SRS này. `system/topic_mark/ClassTopicMarkController.java` chỉ có list topics, get marks, save marks; ClassTopic không có thuộc tính khóa. GlobalExceptionHandler biến NoResourceFoundException thành HTTP 500.

## Phạm vi đối chiếu các use case

“Đã chạy” dưới đây chỉ xác nhận các tình huống liệt kê, không xác nhận toàn bộ use case. “Đọc mã” nghĩa là có implementation nhưng chưa được chứng minh bằng ca thực thi trong lần này.

| Use case | Phần đã kiểm tra | Kết quả và giới hạn |
| --- | --- | --- |
| UC-01 | Danh sách topic, 401, 403 | PASS; chưa kiểm toàn bộ filter/search/paging. |
| UC-02 | Tạo DRAFT, trùng code/version, thiếu technical group, ACTIVE read-only, 12 ca khoảng điểm create/update | Create hợp lệ PASS; 6 ca khoảng điểm create FAIL, 6 ca update PASS. |
| UC-03/04 | Outline CRUD/reorder | Đọc mã; chưa chạy đầy đủ ràng buộc thứ tự, di chuyển, trùng tên. |
| UC-05/06 | Kích hoạt topic không có assessment | Bị từ chối đúng; chưa chạy mọi tổ hợp scheme tổng 100%. |
| UC-07 | Clone topic ACTIVE thành DRAFT, reference source, source giữ ACTIVE | PASS; clone toàn cây và toàn bộ assessment chưa kiểm sâu. |
| UC-08 | Delete topic | Đọc mã; chưa chạy tình huống topic đã được program sử dụng. |
| UC-09 | Export syllabus | PASS, file mở được bằng Apache POI; import/roundtrip chưa kiểm. |
| UC-10 | AI outline | Đọc mã; chưa gọi Gemini. |
| UC-11 | Danh sách program, 401, 403 | PASS. |
| UC-12/13 | ACTIVE read-only, rowVersion stale, kích hoạt program rỗng qua PATCH và PUT | Read-only/locking/PATCH PASS; PUT bypass FAIL. |
| UC-14 | Clone program | Đọc mã; chưa chạy. |
| UC-15 | Danh sách class, 401, 403, class scope | PASS; export class chưa chạy. |
| UC-16/17 | Create/update class, delete class ONGOING | Delete ONGOING bị từ chối đúng; create/date/reference validation chưa chạy. |
| UC-18 | DRAFT chuyển thẳng COMPLETED | Bị từ chối đúng; chưa chạy toàn state machine và history. |
| UC-19 | Danh sách activity theo class | FAIL CM-04. Comment write/edit/delete chưa chạy. |
| UC-20 | Staff assignment/mapping | Đọc mã; chưa chạy với user-service thật. |
| UC-21/22 | Enrollment và terminal states | PATCH PASSED bị chặn đúng; PUT mở lại 3 terminal states FAIL. Create/dedup chưa chạy. |
| UC-23/24 | Transfer, trainee import/export | Đọc mã; chưa chạy nghiệp vụ liên dịch vụ và file roundtrip. |
| UC-25 | My Enrollments, lịch sử trainee khác | FAIL CM-06, CM-08. |
| UC-26/27/28 | Generate/save/activate calendar | Đọc mã; chưa chạy versioning/conflict/milestone synchronization. |
| UC-29 | Danh sách calendar của lớp chưa có lịch | PASS; overview/export chưa chạy. |
| UC-30 | Đọc milestone của lớp | PASS; update/operating-info chưa chạy. |
| UC-31 | Personal schedule với khoảng ngày hợp lệ và không có enrollment | PASS cho kết quả rỗng; chưa kiểm lịch có dữ liệu. |
| UC-32 | Thiếu calendar ACTIVE, ghi attendance lớp đóng | Đều bị từ chối đúng; chưa chạy lưu ma trận thực tế. BR-34/35 có phần UI chưa kiểm. |
| UC-33 | Attendance cá nhân | Đọc mã; chưa chạy. |
| UC-34 | Lưu điểm -0.1, 10.1, 0, 10 | Hai giá trị ngoài khoảng bị từ chối; hai biên hợp lệ lưu được. Cơ chế khóa còn thiếu. |
| UC-35/36 | Lock/unlock và điểm cá nhân | FAIL CM-09, CM-10. |
| UC-37/38/39 | GET 11 danh mục, cùng các ca 401/403 đại diện | PASS; create/update/delete, import/export danh mục chưa kiểm đầy đủ. |
| UC-40 | Năm API với trainee không quyền; attendance filter | FAIL CM-05, CM-07. Test gốc gọi summary với actor hợp lệ vẫn PASS. |

Hai ca gốc còn xác nhận context, internal managed-trainee endpoints và dashboard summary khởi tạo được. Chưa chạy E2E frontend/gateway, PostgreSQL/Flyway, tải đồng thời, dịch vụ AI hoặc tích hợp đầy đủ với user-service. Do đó chưa đủ cơ sở nghiệm thu 40 use case.

## Thứ tự xử lý

Ưu tiên quyền dashboard/lịch sử và lỗi activity 500; tiếp theo chặn các đường PUT bỏ qua validation. Bổ sung My Enrollments và toàn bộ publication/lock marks trước khi chuyển luồng learner sang service mới. Sau khi sửa, chạy lại cùng bộ test rồi bổ sung kiểm thử PostgreSQL, gateway và những use case đang chỉ được đọc mã.
