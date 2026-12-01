alter table candidate_group_members
drop
constraint if exists candidate_group_members_invitation_email_status_check;

alter table candidate_group_members
    add column if not exists invitation_email_status varchar (20) not null default 'NOT_SENT',
    add column if not exists invitation_email_attempts integer not null default 0,
    add column if not exists invitation_email_next_at timestamp (6) with time zone,
    add column if not exists invitation_email_at timestamp (6) with time zone,
    add column if not exists invitation_email_error varchar (300),
    add column if not exists invitation_email_zone varchar (64);

alter table candidate_group_members
drop
constraint if exists ck_candidate_member_email;

alter table candidate_group_members
    add constraint ck_candidate_member_email check (
        (invitation_email_status = 'PENDING') = (invitation_email_next_at is not null)
            and (invitation_email_status = 'PENDING') = (invitation_email_zone is not null)
            and (invitation_email_status = 'QUEUED') = (invitation_email_at is not null)
        );

create index if not exists ix_candidate_member_email_due
    on candidate_group_members (invitation_email_next_at)
    where invitation_email_status = 'PENDING';
