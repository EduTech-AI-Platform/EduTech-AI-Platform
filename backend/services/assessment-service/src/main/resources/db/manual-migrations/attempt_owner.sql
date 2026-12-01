alter table assessment_attempts
    alter column user_id drop not null;
alter table assessment_attempts
    add column participant_id uuid;
alter table assessment_attempts
    add column owner_key varchar(40);

update assessment_attempts
set owner_key = 'u:' || user_id::text;

alter table assessment_attempts
    alter column owner_key set not null;

alter table assessment_attempts
    add constraint ck_attempt_owner check (
        (user_id is not null and participant_id is null and owner_key = ('u:' || user_id::text))
            or (user_id is null and participant_id is not null and owner_key = ('g:' || participant_id::text))
        );

alter table assessment_attempts drop constraint uk_attempt_number;
alter table assessment_attempts
    add constraint uk_attempt_number unique (assessment_id, owner_key, attempt_number);

drop index uk_attempt_in_progress;
create unique index uk_attempt_in_progress
    on assessment_attempts (assessment_id, owner_key) where status = 'IN_PROGRESS';
