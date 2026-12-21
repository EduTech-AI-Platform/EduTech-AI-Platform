# Test Management feature

This feature owns Test team's test/score pages, APIs, DTOs, and feature-specific UI. Auto-CRUD schema and route metadata belong in `crud-configs/`; rendered page components belong in `pages/`. The pre-existing `student-score` and `topic-mark-gradebook` demonstrations were placed here because they model test results. Common authentication, layouts, CRUD/table infrastructure, and UI primitives belong in `src/shared/`.

### Tệp trong câu hỏi

- Dùng bucket Cloudflare R2 riêng tư. Điền biến môi trường theo `backend/services/docker/question-media.env.example`. Trên Windows, chạy `scripts/start-assessment-r2.ps1` để nạp `question-media.env` khi khởi động assessment-service.
- Dùng nút tải media trong trình soạn thảo để chèn ảnh, âm thanh hoặc video ở vị trí con trỏ. Giới hạn mỗi tệp là 5 MiB cho ảnh, 20 MiB cho âm thanh và 100 MiB cho video. Mỗi phiên bản câu hỏi có tối đa 10 tệp và tổng 200 MiB.
- Bài làm dùng media của phiên bản câu hỏi đã ghim. Tệp trong phần giải thích xuất hiện trong báo cáo khi đáp án được phép công bố. Đường dẫn R2 có hiệu lực 15 phút.
- Trong form câu hỏi Quiz, giải thích được thu gọn sau nút **Add explanation**; giải thích đã lưu vẫn hiện khi sửa. Ô đáp án thấp, trải dài theo chiều ngang; nút tải media nằm cùng hàng ở cuối ô nhập, không có các nút định dạng văn bản. Các đáp án trùng được viền đỏ nhạt trực tiếp trên từng ô, không hiện thông báo riêng.


## EXM-012 — màn hình phân công đánh giá

- Trang: `pages/peer-review/PeerReviewAssignmentsPage.tsx`.
- Xem trước: `/preview/peer-review-assignments` (không yêu cầu đăng nhập); route `/peer-reviews/assignments` dùng guard đăng nhập hiện có. Menu thật vẫn do backend quản lý.
- `components/peer-review/` tách cấu hình, kết quả phân công và rubric preview; dùng lại MainLayout và shared UI primitives.
- `hooks/usePeerReviewAssignments.ts` quản lý query/mutation. Route `/peer-reviews/assignments` dùng HTTP adapter `api/peer_review_http.api.ts`; `/preview/peer-review-assignments` dùng adapter trong bộ nhớ `api/peer_review_preview.api.ts`. Không tự fallback từ API lỗi sang demo. Các types UI ở `types/peer_review.ts` được map từ DTO grading.
- Demo có hai assessment: Java OOP đã có hai phân công PEER; Java thực hành chưa có. Có thể tạo hai lượt PEER, gọi lại để xem kết quả giữ nguyên, rubric/version được lấy từ assessment, không chọn lại trong modal. Hạn hoàn thành tùy chọn; nếu nhập phải ở tương lai. Tải lại sẽ khôi phục dữ liệu mẫu.
- Mỗi lượt gắn cả bài nộp (ba câu trả lời minh họa). Rubric tổng tối đa 10 **cho mỗi câu** tự luận/lập trình; chưa tính tổng điểm assessment.
- Admin route thật gọi grading; tên/email User chưa có contract nên hiển thị UUID, không dựng danh tính. Auth principal/tenant runtime thật vẫn cần nhóm phụ trách tích hợp. Route preview không phải bằng chứng quyền production đã hoàn thành.
- Kiểm tra: `npx vitest run src/features/testmanagement/pages/peer-review/PeerReviewAssignmentsPage.test.tsx`, `npm run build`.


### Bài cần đánh giá — Học viên

- Preview: `/preview/assigned-reviews`; route đăng nhập: `/peer-reviews/my-assignments`.
- `pages/peer-review/AssignedReviewsPage.tsx`: tiêu đề, thống kê toàn bộ danh sách, tìm kiếm không dấu, lọc trạng thái, phân trang, loading/error/empty/retry và làm mới.
- `components/peer-review/AssignedReviewCard.tsx` và `ReviewPreviewDialogs.tsx`: thẻ cả bài nộp, hướng dẫn chấm điểm và popup chỉ đọc toàn bộ câu hỏi/câu trả lời/rubric. Tên tác giả sử dụng alias ẩn danh trong mẫu.
- `hooks/useAssignedReviews.ts`, `api/assigned_reviews_preview.api.ts`, `types/assigned_review.ts`: dữ liệu minh họa độc lập theo học viên Bob, tái sử dụng rubric/config mẫu Admin. **Hai màn preview chưa đồng bộ phân công với nhau** và chưa gọi backend. Không chứa danh tính thật của tác giả bài ẩn danh.
- Nút `Xem bài được giao` hiện mở nội dung chỉ đọc, chưa phải form chấm/gửi batch. Các trạng thái/tiến độ trong list là dữ liệu mẫu. Không dùng route chỉ đăng nhập như bằng chứng đã kiểm tra quyền learner/tenant ở production.
- Test hai màn: `npx vitest run src/features/testmanagement/pages/peer-review`.


### Chi tiết đánh giá — mẫu Stitch (3)

- Mở từ nút `Bắt đầu đánh giá` trong danh sách hoặc trực tiếp `/preview/assigned-reviews/demo-review-oop`. Route đăng nhập tương ứng: `/peer-reviews/my-assignments/:assignmentId`.
- `pages/peer-review/ReviewDetailPage.tsx` dùng lại MainLayout; components `ReviewAnswerViewer`, `ReviewCriteriaForm`, `ReviewSubmitDialog` chia phần bài nộp, tiêu chí và xác nhận. Popup xem bài cũ đã được thay bằng trang chi tiết.
- Mỗi câu có rubric snapshot riêng trong `answers[].rubric`. Chọn câu không mất input. Chấm đủ tất cả câu/tiêu chí, chấp nhận điểm0, tối đa2 chữ số thập phân, dấu chấm hoặc dấu phẩy. Mỗi câu tối đa10; không tự cộng/trung bình thành điểm assessment. Nhận xét tùy chọn.
- Gửi theo một batch có requestId riêng mỗi câu; giữ input và requestIds khi gửi lỗi/chưa sửa dữ liệu. Thành công chuyển toàn bộ sang chỉ xem, list cập nhật đã hoàn thành và có thể mở lại kết quả. Chặn chỉnh/gửi khi hết hạn hoặc `canSubmit=false`.
- `hooks/useReviewScoring.ts` giữ trạng thái màn, `utils/review_scoring.utils.ts` xử lý validation/progress/payload; `types/review_scoring.ts` là model preview. Adapter `getAssignedReviewsPreviewSession()` dùng chung cho list/detail trong bộ nhớ module. Kết quả gửi thử tồn tại khi chuyển list/detail cùng phiên, tải lại sẽ reset; input chưa gửi mất khi rời trang. Màn Admin preview vẫn độc lập.
- Không có HTTP/DB submission thật, không có API lưu nháp, không chứa ID UUID production. Phải map DTO/scope/canSubmit từ grading trước khi nối hệ thống thật; module này chưa thay cho kiểm tra quyền, transaction hoặc idempotency của backend.
- Test: `npx vitest run src/features/testmanagement/pages/peer-review src/features/testmanagement/api/assigned_reviews_preview.api.test.ts`.


### Quản lý yêu cầu đánh giá theo assessment + SELF/PEER

Admin chọn **Bài đánh giá**, **Loại đánh giá SELF/PEER**, rubric/version và hạn hoàn thành.
Không còn chọn đợt, nút Tạo đợt mới hoặc roundId. Danh sách thể hiện các phân công của
assessment/type đang chọn. SELF giao chính chủ tự chấm; PEER phân công tự động theo vòng.

Một nút **Hủy yêu cầu SELF/PEER** đặt phía trên bảng, chỉ hủy toàn bộ phân công thuộc
assessment/type đang chọn; bỏ các nút hủy lặp trên mỗi dòng. Modal nêu rõ assessment/type,
giữ điểm/nhận xét/snapshot, không ảnh hưởng loại khác hay assessment khác. Các dòng
sau hủy giữ trạng thái CANCELLED và tiến độ thật, chỉ xem lịch sử. Sửa hạn áp dụng đồng loạt cho các phân công chưa hoàn thành của đúng assessment/type. Retry không tạo trùng/khôi phục yêu cầu đã hủy.

Gateway/hook preview scope theo assessment/type; configurationVersion độc lập version
sửa hạn. Learner card/detail hỗ trợ CANCELLED readonly, không tính canceled vào pending.
Backend thật kiểm tra permission/eligibility/tenant; UI không thay cho các kiểm tra đó.

UI vẫn là **adapter trong bộ nhớ, chưa gọi backend thật**. Admin preview độc lập session
learner/scoring; thao tác hủy ở Admin không tự thay demo learner. Tải lại reset demo.

```sh
rtk proxy npx vitest run src/features/testmanagement/pages/peer-review src/features/testmanagement/api/assigned_reviews_preview.api.test.ts src/features/testmanagement/api/peer_review_preview.api.test.ts
rtk proxy npm run build
```

### Modal tạo yêu cầu đánh giá — 26/10/2026

Khối cấu hình đã chuyển vào `components/peer-review/CreateReviewRequestDialog.tsx`.
Trang chính chỉ có bộ lọc Bài đánh giá đang xem/Loại đang xem, bảng phân công và nút
Tạo yêu cầu đánh giá. Modal dùng lại AssignmentConfiguration/RubricPreview/shared Dialog;
chứa SELF/PEER, assessment, rubric/version/deadline và quy tắc phân công.

Draft modal độc lập bộ lọc danh sách. Đóng không đổi scope đang xem hoặc tạo dữ liệu;
mở lại lấy assessment/type đang xem và cấu hình mặc định. Thành công đóng modal,
chuyển list đúng assessment/type vừa tạo và hiện kết quả. Lỗi giữ input/retry. Khi pending
khóa đóng/fields/submit; useRef chống gửi lặp nhanh. Có cuộn dọc trên màn hình hẹp và
trả focus về nút mở sau khi đóng. Không sửa API/backend; vẫn memory preview.

### Danh sách assessment và chi tiết — 26/10/2026

Trang chính `/preview/peer-review-assignments` hiển thị **Danh sách assessment được
phân công**, một thẻ cho mỗi assessment có phân công (gom SELF/PEER); có tìm theo tên,
nhãn loại, số phân công, số hoàn thành và số hủy. Chọn thẻ mở màn chi tiết trong cùng
trang; nút Danh sách assessment trở lại tổng quan. Assessment chưa tạo đánh giá không
nằm trong danh sách, vẫn chọn được trong modal Tạo đánh giá.

Modal giữ chọn Assessment cần đánh giá, SELF/PEER, rubric/version/deadline và preview;
nút xác nhận đổi thành Tạo đánh giá. Tạo thành công chuyển vào chi tiết assessment vừa
tạo. Bảng từng người chấm/chủ bài chỉ ở chi tiết, reuse AssignmentResults và nghiệp vụ
sửa hạn/hủy theo assessment/type. Không thêm nhiều đợt hoặc đổi backend.

### Áp dụng mẫu Stitch 4 — 26/10/2026

Nguồn mẫu: Downloads/stitch_fams_peer_review_system 4, hai màn Admin. Dùng React/shared
MainLayout/Dialog/Button/Badge/Progress hiện có, không import HTML/CDN hoặc thay shell/Auth.
- AssessmentReviewList.tsx: danh sách dạng hàng, nhãn SELF/PEER, trạng thái riêng theo loại,
  tiến độ và nút Xem chi tiết. Header tổng phân công/tỷ lệ lấy từ dữ liệu thật trong preview.
- ReviewConfigurationSummary.tsx: bốn ô rubric/version, anonymity, deadline, progress.
  Nhiều deadline riêng thì ghi Theo từng phân công thay vì giả một hạn chung.
- Chi tiết có tab SELF/PEER, empty state khi loại chưa cấu hình, tìm người chấm/chủ bài,
  bảng reuse AssignmentResults. Hủy đồng bộ banner/status/table/list; giữ điểm và progress.
- Modal form gọn theo mẫu, assessment/type cùng hàng, type dạng radio, anonymity checkbox
  cho PEER (SELF clear+disabled), rubric preview dưới, nút tạo ở footer sau rubric.
  ReviewAllocationInput/Preview thêm anonymous optional, memory gateway kiểm tra retry/config.
- Giữ dataset demo Java hiện có, không chép các con số83/78.3%, nhãn đồng bộ hoặc lớp/học kỳ
  không có nguồn xác minh trong mẫu. Chưa nối HTTP backend/learner preview, không DB writes.

UI refinement Stitch4: toolbar chung title/search/create, rubric compact theo hàng, modal max-w4xl và footer, bảng chi tiết đổi action về cuối và tách progress/status. Dùng shared MainLayout hiện có, chưa xác minh pixel-match live do browser control bị tắt.


Trang chi tiết Admin (Stitch 4): hero riêng, ẩn thống kê tổng quan; header yêu cầu và bốn ô thông tin cùng panel; tìm kiếm nằm trong header bảng phân công. Giữ luồng SELF/PEER, sửa hạn và hủy mềm. Build/27 tests/ESLint đã qua; chưa đối chiếu screenshot live do browser control tắt.


Modal tạo đánh giá lấy rubric/phiên bản từ assessment đang chọn và chỉ hiển thị tiêu chí, không cho chọn lại. Preview khai báo binding Java OOP v1 / Java thực hành v2; thiếu binding hoặc phiên bản thì chặn tạo. Chưa nối dữ liệu assessment-service thật, API backend chưa thay đổi. 28 tests/5 files, build và ESLint targeted đã qua.


### Sửa hạn chung của yêu cầu — 27/10/2026

Nút Sửa hạn cạnh Hủy yêu cầu mở một modal nhập deadline duy nhất; bỏ selector phân
công. Cập nhật toàn bộ phân công chưa hoàn thành thuộc assessment và SELF/PEER đang
xem. Bài hoàn thành giữ hạn/kết quả cũ; yêu cầu hủy hoặc tất cả đã hoàn thành không
được sửa. Để trống bỏ hạn. Preview gateway trả toàn bộ rows của type và tăng cùng
configurationVersion (dùng chung cho sửa hạn/hủy); hook merge mọi row vào cache.
Backend endpoint tương ứng PATCH /api/v1/answer-reviews/assessments/{assessmentId}/assignments?type=SELF|PEER,
body expectedVersion/dueAt. UI hiện chưa gửi HTTP thật. Các đoạn tài liệu lịch sử nói
sửa hạn riêng từng phân công đã được thay thế bởi yêu cầu này.


### HTTP Admin — 27/10/2026

- Mở `/peer-reviews/assignments` sau đăng nhập/guard hiện có. List dùng GET
  `/api/v1/answer-reviews/management/assignments?page=N&size=100`, đọc đủ các trang;
  không dùng GET learner assignments để quản lý.
- Tạo POST `/assignments?type=SELF|PEER`; sửa hạn PATCH
  `/assessments/{assessmentId}/assignments?type=...` với expectedVersion của cấu hình;
  hủy DELETE cùng path với type/expectedVersion. Sau mỗi write đọc lại rows từ API,
  giữ status/tiến độ thật. Không retry write tự động. Nếu write thành công nhưng đọc
  lại lỗi, thông báo rõ backend đã nhận và yêu cầu refresh trước khi thao tác tiếp.
- Dùng shared Axios để giữ token/interceptor hiện có; không gửi tenantId/userId giả,
  không thêm X-Dev-User hoặc bật bypass. Backend kiểm tra ASSIGN + tenant + scope.
- Vite proxy `/grading-api` tới API Gateway ở `localhost:8090`, bỏ prefix rồi
  chuyển nguyên path `/api/v1/...`. Gateway định tuyến `/api/v1/answer-reviews/**`
  và `/api/v1/rubric-proposals/**` tới Grading Service qua Eureka. Trong môi trường
  deploy, reverse proxy phải chuyển `/grading-api` tới API Gateway hoặc
  `VITE_GRADING_API_URL` phải là origin của API Gateway.
- Vite proxy `/ws/monitoring` tới API Gateway; Gateway chuyển WebSocket tới
  Attempt Service qua Eureka. Gateway chỉ cho phép handshake đi qua; Attempt Service
  vẫn xác thực JWT trong STOMP CONNECT.
  Assessment catalog tiếp tục dùng assessmentApi/shared Axios hiện có (8090 proxy).
- Catalog assessment lấy banks.questions[].rubricId. Contract hiện chưa có pinned
  version; UI chỉ tái sử dụng binding đã có từ cấu hình phân công, và đối chiếu rubric
  câu hỏi nếu có. Assessment mới chưa có binding/version hoặc dùng nhiều rubric thì
  khóa tạo với giải thích, không tự chọn latest. Cần nhóm Assessment cung cấp version
  đã gắn để mở tạo cho các assessment đó. Không đổi Assessment/User/Course.
- Rubric criteria lấy snapshot của grading để xem lịch sử không phụ thuộc rubric đã
  thay đổi. Backend chưa có tên rubric/User profile nên UI ghi `Rubric <UUID>` và UUID
  người chấm/chủ bài. Chưa biết người bị loại khỏi vòng thì không hiển thị số 0 giả.
- Route `/preview/...` vẫn local-only, không ghi DB. Learner list/detail hiện chưa nối
  HTTP trong mốc này; Admin HTTP và learner preview không chia sẻ session.


### Giao diện học viên Stitch 5 — 27/10/2026

Hai màn preview `/preview/assigned-reviews` và `/preview/assigned-reviews/:assignmentId`
đã đổi theo Stitch5: hero trắng, statistics/state colors, bộ lọc SELF/PEER và reset,
thẻ bài có progress và xem trước đề/rubric; detail dùng question cards xanh và split
bài nộp/rubric ~60/40. Criterion cards riêng, điểm chỉ tính từng câu /10; không có
điểm tổng assessment hoặc autosave. Hủy/đã gửi chỉ đọc. Giữ MainLayout/shared UI và
mô hình dữ liệu hiện có, không seed thêm dữ liệu từ ảnh. Learner vẫn memory preview,
Admin HTTP giữ nguyên. 41 tests/6 files và targeted ESLint pass; build còn lỗi cũ ở
AssessmentCreatePage.tsx:90. Chưa screenshot QA live vì browser control bị tắt.

Stitch5 refinement: bỏ tiêu đề phụ của list, filter bar compact, palette badge theo mẫu, statistics có họa tiết tròn/đơn vị đúng ngữ cảnh, ngày hạn HH:mm - dd/MM/yyyy, bỏ metadata lặp ở toolbar detail. Giữ list và pagination chung khung theo yêu cầu riêng. 41 tests/6 files và targeted ESLint pass.


### Khung trang Stitch5 riêng cho learner — 27/10/2026

Hai learner pages dùng ReviewStitchLayout (sidebar288/header64/content24), kế thừa font
có sẵn của ứng dụng; bộ font Stitch5 đã bỏ theo yêu cầu. CSS scoped trong feature;
MainLayout chung/Admin/Auth không sửa. Sidebar kết quả lọc status=SUBMITTED; help mở
guide. Profile lấy Auth thực, không gán tên/học kỳ trong ảnh. Bố cục detail7/5,
codeviewerreadonly và rubriccards theo mẫu. API/draft/batch/score rules giữ nguyên.
43tests/7files, targeted ESLint và Vite bundle pass; full npm build còn lỗi TypeScript
AssessmentCreatePage.tsx90. Chưa xác minh pixelmatch runtime vì browser control tắt.


### API học viên — 27/10/2026 (thay thông tin learner còn preview ở các mốc cũ)

- `/peer-reviews/my-assignments` và `/peer-reviews/my-assignments/:assignmentId`
  dùng `api/learner_review_http.api.ts`; `/preview/assigned-reviews...` giữ demo.
- GET `/api/v1/answer-reviews/assignments?page=N&size=100` lấy đủ trang; form của
  từng assignment lấy qua GET `/assignments/{id}/form` để lấy các câu và rubric.
  Chưa có summarycriteria trong list nên hiện đọc form theo từng bài; không gọi API
  manager hoặc suy ra reviewer/tenant từ input. Lỗi API hiển thị lỗi, không fallback.
- Detail GET form + GET `/assignments/{id}/reviews`. Backend form bổ sung dueAt,
  versionNumber, reviewRequestIds theo publicAnswerId của chính reviewer. Không suy
  rubric version từ assessment.versionNumber, không giả danh tính chủ bài. Câu không
  reviewable hiển thị chỉ đọc riêng, không đưa vào batch/rubric/điểm tổng.
- POST `/assignments/{id}/reviews/batch` gửi SELF/PEER theo assignment, requestId
  ổn định qua retry, criterionId đúng snapshot. Bài chấm một phần dùng requestId cũ
  khi gửi lại câu đã lưu; thiếu IDs thì khóa submit để tránh ghi trùng. Điểm lịch sử
  null không quy đổi0. Thành công GET lại form/results từ server và chuyển readonly.
- Live UI ghi rõ gửi vào hệ thống, không hiển thị nhãn demo khi lưu thật. Không auto
  retry write; write thành công nhưng reload lỗi báo rõ để người dùng mở lại bài.
  Shared Axios/token/proxy `/grading-api` như Admin; không thêm bypass/tenant headers.
- Cần restart grading nhận fields mới trước test UI. Chưa gọi API ghi lên PostgreSQL
  thật; backend Auth principal/tenant/Answer integrations vẫn cần cấu hình nhóm.
  User displayName lấy Auth đang đăng nhập, course chưa có contract nên chỉ ghi bài
  được giao từ hệ thống. Demo vẫn riêng session; live đọc lại backend khi mở list.

### Liên kết rubric tạm cho demo (27/10/2026)

`api/review_rubric_demo.config.ts` bật liên kết trong môi trường Vite DEV: assessment `f681a626-7636-44db-8d77-e4107398fd9e` → rubric `08136fee-b6c9-4101-bf8f-3d8beae44cbe`, version 1. Chạy `npm run dev`, vào `/peer-reviews/assignments`, chọn đúng assessment trong modal Tạo đánh giá. Modal có nhãn demo; không ghi liên kết vào Assessment DB. Tiêu chí đọc từ API version thật, Auth/tenant và grading writes giữ nguyên. Production build không bật liên kết. Đặt `enabled=false` trong file hoặc bỏ entry khi nhóm Assessment hoàn tất. Cấu hình không giả lập bài nộp/eligibility; PEER cần ít nhất hai submitted works hợp lệ. Rubric phải cùng tenant với assessment; không sửa tenant để bỏ qua kiểm tra. Existing assignments dùng snapshot cũ và chặn nếu config demo khác binding đã có.
