create table candidate_group_members
(
    id                uuid         not null primary key,
    is_active         boolean      not null,
    created_at        timestamp(6) not null,
    created_by        bigint,
    updated_at        timestamp(6) not null,
    updated_by        bigint,
    group_id          uuid         not null references candidate_groups (id),
    email             varchar(254) not null,
    full_name         varchar(150) not null,
    invitation_status varchar(20)  not null default 'NOT_INVITED',
    constraint uk_candidate_member_email unique (group_id, email),
    constraint ck_candidate_member_email_lower check (email = lower(email))
);
