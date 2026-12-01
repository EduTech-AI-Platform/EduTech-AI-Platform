create table assessment_attempts
(
    id             uuid                        not null primary key,
    is_active      boolean                     not null,
    created_at     timestamp(6)                not null,
    created_by     bigint,
    updated_at     timestamp(6)                not null,
    updated_by     bigint,
    lock_version   bigint                      not null,
    assessment_id  uuid                        not null references assessments (id),
    user_id        bigint,
    participant_id uuid,
    owner_key      varchar(40)                 not null,
    attempt_number integer                     not null,
    status         varchar(20)                 not null check (status in ('IN_PROGRESS', 'SUBMITTED')),
    started_at     timestamp(6) with time zone not null,
    deadline_at    timestamp(6) with time zone not null,
    submitted_at   timestamp(6) with time zone,
    submit_reason  varchar(20) check (submit_reason in ('USER', 'TIMEOUT')),
    constraint ck_attempt_owner check (
        (user_id is not null and participant_id is null and owner_key = ('u:' || user_id::text))
            or (user_id is null and participant_id is not null and owner_key = ('g:' || participant_id::text))
        ),
    constraint uk_attempt_number unique (assessment_id, owner_key, attempt_number)
);

create unique index uk_attempt_in_progress
    on assessment_attempts (assessment_id, owner_key) where status = 'IN_PROGRESS';

create index ix_attempts_open_deadline
    on assessment_attempts (deadline_at) where status = 'IN_PROGRESS';

create table attempt_answers
(
    id                     uuid                        not null primary key,
    is_active              boolean                     not null,
    created_at             timestamp(6)                not null,
    created_by             bigint,
    updated_at             timestamp(6)                not null,
    updated_by             bigint,
    attempt_id             uuid                        not null references assessment_attempts (id) on delete cascade,
    assessment_question_id uuid                        not null references assessment_questions (id),
    text_answer            text,
    saved_at               timestamp(6) with time zone not null,
    constraint uk_attempt_answer unique (attempt_id, assessment_question_id)
);

create table attempt_answer_options
(
    attempt_answer_id uuid not null references attempt_answers (id) on delete cascade,
    option_id         uuid not null references question_options (id),
    primary key (attempt_answer_id, option_id)
);
