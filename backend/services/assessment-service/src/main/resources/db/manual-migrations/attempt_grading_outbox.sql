create table attempt_grading_outbox
(
    attempt_id      uuid                        not null primary key references assessment_attempts (id),
    status          varchar(10)                 not null check (status in ('PENDING', 'SENT', 'FAILED')),
    attempts        integer                     not null,
    next_attempt_at timestamp(6) with time zone not null,
    created_at      timestamp(6) with time zone not null,
    sent_at         timestamp(6) with time zone,
    last_error      varchar(500),
    version         bigint                      not null
);

create index ix_grading_outbox_due
    on attempt_grading_outbox (next_attempt_at) where status = 'PENDING';

insert into attempt_grading_outbox (attempt_id, status, attempts, next_attempt_at, created_at, version)
select id, 'PENDING', 0, now(), now(), 0
from assessment_attempts
where status = 'SUBMITTED';
