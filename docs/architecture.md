# Architecture

```text
                 ┌─────────────────┐
                 │ React Frontend  │ :5173
                 └────────┬────────┘
                          │ REST
                 ┌────────▼────────┐
                 │   API Gateway   │ :8090
                 └────────┬────────┘
       ┌──────────────────┼──────────────────┐
       ▼                  ▼                  ▼
  user-service      course-service     assessment-service
       │                  │                  │
     userdb            coursedb         assessmentdb

  attempt-service ── attemptdb
  grading-service ── gradingdb
  notification-service ── notificationdb
  reporting-service ── read models/events

       discovery-server :8761     RabbitMQ     Redis
```

## Bounded contexts

- User: account, profile, role, permission, department.
- Course: course, training program, class, enrollment, schedule.
- Assessment: question bank, rubric, assessment policy, invitation.
- Attempt: exam attempt, monitoring, anomaly signal.
- Grading: automatic/manual grading and review.
- Notification: email delivery and retry.
- Reporting: read-only projections and exports.

## Migration strategy

Monolith cũ nên được tách dần theo bounded context. Bắt đầu bằng notification,
sau đó course/user, rồi assessment/attempt/grading. Không chia sẻ database giữa
monolith và service mới ngoài giai đoạn migration có kiểm soát.
