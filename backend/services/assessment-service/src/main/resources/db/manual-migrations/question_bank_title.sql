alter table question_banks
    add column if not exists normalized_name varchar (200);
alter table question_banks
    add column if not exists is_shared boolean not null default false;

update question_banks
set normalized_name = lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
where normalized_name is null;

do
$$
begin
        if
exists (select 1 from question_banks group by normalized_name having count(*) > 1) then
            raise exception 'Some question banks have the same title after normalization. Rename them before applying this migration.';
end if;
end
$$;

alter table question_banks
    alter column normalized_name set not null;

create unique index if not exists uq_question_banks_normalized_name
    on question_banks (normalized_name);
