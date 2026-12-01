alter table candidate_group_members
drop
constraint if exists candidate_group_members_invitation_status_check;

alter table candidate_group_members
    add column if not exists invitation_token_hash varchar (64),
    add column if not exists invited_at timestamp (6) with time zone,
    add column if not exists invitation_expires_at timestamp (6) with time zone,
    add column if not exists invitation_count integer not null default 0;

alter table candidate_group_members
drop
constraint if exists ck_candidate_member_invitation;

alter table candidate_group_members
    add constraint ck_candidate_member_invitation check (
        (invitation_status = 'INVITED') = (invitation_token_hash is not null)
            and (invitation_status = 'INVITED') = (invitation_expires_at is not null)
        );

create unique index if not exists uk_candidate_member_token_hash
    on candidate_group_members (invitation_token_hash)
    where invitation_token_hash is not null;
