create table candidate_groups
(
    id              uuid                        not null primary key,
    is_active       boolean                     not null,
    created_at      timestamp(6)                not null,
    created_by      bigint,
    updated_at      timestamp(6)                not null,
    updated_by      bigint,
    name            varchar(100)                not null,
    normalized_name varchar(100)                not null,
    assessment_id   uuid                        not null references assessments (id),
    starts_at       timestamp(6) with time zone not null,
    ends_at         timestamp(6) with time zone not null,
    constraint uk_candidate_group_name unique (normalized_name),
    constraint ck_candidate_group_window check (ends_at > starts_at)
);

create index ix_candidate_group_owner on candidate_groups (created_by, starts_at desc);
