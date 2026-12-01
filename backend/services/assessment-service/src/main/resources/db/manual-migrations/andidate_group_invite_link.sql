alter table candidate_groups
    add column if not exists access_token varchar (64),
    add column if not exists status varchar (20) not null default 'ACTIVE',
    add column if not exists max_participants integer not null default 500;

update candidate_groups
set access_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
where access_token is null;

alter table candidate_groups
    alter column access_token set default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') ,
alter
column access_token set not null,
    alter
column starts_at drop
not null,
    alter
column ends_at drop
not null;

alter table candidate_groups drop constraint if exists uk_candidate_group_name;
drop index if exists uk_candidate_group_name;
alter table candidate_groups drop constraint if exists ck_candidate_group_window;
alter table candidate_groups drop constraint if exists ck_candidate_group_status;
alter table candidate_groups drop constraint if exists ck_candidate_group_capacity;

alter table candidate_groups
    add constraint ck_candidate_group_window
        check (starts_at is null or ends_at is null or ends_at > starts_at),
    add constraint ck_candidate_group_status
        check (status in ('ACTIVE', 'REVOKED')),
    add constraint ck_candidate_group_capacity
        check (max_participants between 1 and 5000);

create unique index if not exists ux_candidate_group_access_token
    on candidate_groups (access_token);
create unique index if not exists ux_candidate_group_assessment_name
    on candidate_groups (assessment_id, normalized_name);
