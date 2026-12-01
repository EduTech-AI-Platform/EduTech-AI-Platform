alter table candidate_groups
    add column if not exists owner_name varchar (255);
