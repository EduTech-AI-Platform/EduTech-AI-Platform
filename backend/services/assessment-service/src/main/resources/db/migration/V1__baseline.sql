create table assessment_banks
(
    is_active      boolean      not null,
    question_count integer      not null,
    created_at     timestamp(6) not null,
    created_by     bigint,
    updated_at     timestamp(6) not null,
    updated_by     bigint,
    assessment_id  uuid         not null,
    bank_id        uuid,
    id             uuid         not null,
    primary key (id),
    unique (assessment_id, bank_id)
);
create table assessment_categories
(
    is_active   boolean      not null,
    created_at  timestamp(6) not null,
    created_by  bigint,
    updated_at  timestamp(6) not null,
    updated_by  bigint,
    id          uuid         not null,
    code        varchar(100) not null unique,
    name        varchar(100) not null,
    description varchar(500),
    primary key (id)
);
create table assessment_policies
(
    is_active         boolean      not null,
    created_at        timestamp(6) not null,
    created_by        bigint,
    updated_at        timestamp(6) not null,
    updated_by        bigint,
    assessment_id     uuid         not null unique,
    id                uuid         not null,
    policy_version_id uuid         not null,
    primary key (id)
);
create table assessment_questions
(
    is_active     boolean      not null,
    order_index   integer      not null,
    created_at    timestamp(6) not null,
    created_by    bigint,
    updated_at    timestamp(6) not null,
    updated_by    bigint,
    assessment_id uuid         not null,
    bank_id       uuid         not null,
    id            uuid         not null,
    question_id   uuid         not null,
    revision_id   uuid         not null,
    difficulty    varchar(255) not null check ((difficulty in ('EASY', 'MEDIUM', 'HARD'))),
    primary key (id),
    unique (assessment_id, question_id)
);
create table assessments
(
    duration_minutes integer      not null,
    easy_count       integer,
    hard_count       integer,
    is_active        boolean      not null,
    max_attempts     integer      not null,
    medium_count     integer,
    question_count   integer,
    version_number   integer,
    close_at         timestamp(6) with time zone,
    created_at       timestamp(6) not null,
    created_by       bigint,
    open_at          timestamp(6) with time zone,
    tenant_id        bigint,
    updated_at       timestamp(6) not null,
    updated_by       bigint,
    category_id      uuid         not null,
    id               uuid         not null,
    series_id        uuid,
    title            varchar(100) not null,
    description      varchar(1000),
    status           varchar(255) not null check ((status in ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'))),
    type             varchar(255) not null check ((type in ('QUIZ', 'ESSAY', 'FILE_UPLOAD', 'URL', 'CODING'))),
    primary key (id)
);
create table bank_questions
(
    current_revision_number integer      not null,
    ever_activated          boolean      not null,
    is_active               boolean      not null,
    created_at              timestamp(6) not null,
    created_by              bigint,
    lock_version            bigint       not null,
    updated_at              timestamp(6) not null,
    updated_by              bigint,
    bank_id                 uuid         not null,
    id                      uuid         not null,
    difficulty              varchar(255) not null check ((difficulty in ('EASY', 'MEDIUM', 'HARD'))),
    status                  varchar(255) not null check ((status in ('DRAFT', 'ACTIVE', 'ARCHIVED'))),
    type                    varchar(255) not null check ((type in ('QUIZ', 'ESSAY', 'CODING'))),
    primary key (id)
);
create table coding_language_templates
(
    is_active    boolean      not null,
    created_at   timestamp(6) not null,
    created_by   bigint,
    updated_at   timestamp(6) not null,
    updated_by   bigint,
    id           uuid         not null,
    settings_id  uuid         not null,
    language     varchar(20)  not null check ((language in ('JAVA','CPP','PYTHON'))),
    starter_code text         not null,
    primary key (id),
    unique (settings_id, language)
);
create table coding_question_settings
(
    is_active          boolean      not null,
    memory_limit_mb    integer      not null,
    time_limit_ms      integer      not null,
    created_at         timestamp(6) not null,
    created_by         bigint,
    updated_at         timestamp(6) not null,
    updated_by         bigint,
    id                 uuid         not null,
    revision_id        uuid         not null unique,
    constraints        text,
    input_description  text,
    output_description text,
    primary key (id)
);
create table coding_test_cases
(
    is_active       boolean       not null,
    order_index     integer       not null,
    points          numeric(8, 2) not null,
    created_at      timestamp(6)  not null,
    created_by      bigint,
    updated_at      timestamp(6)  not null,
    updated_by      bigint,
    id              uuid          not null,
    settings_id     uuid          not null,
    visibility      varchar(20)   not null check ((visibility in ('SAMPLE', 'HIDDEN'))),
    expected_output text          not null,
    input_data      text          not null,
    primary key (id)
);
create table essay_allowed_file_extensions
(
    settings_id uuid        not null,
    extension   varchar(20) not null,
    primary key (settings_id, extension)
);
create table essay_question_settings
(
    is_active           boolean      not null,
    created_at          timestamp(6) not null,
    created_by          bigint,
    max_file_size_bytes bigint,
    updated_at          timestamp(6) not null,
    updated_by          bigint,
    id                  uuid         not null,
    revision_id         uuid         not null unique,
    primary key (id)
);
create table essay_submission_modes
(
    settings_id uuid         not null,
    mode        varchar(255) not null check ((mode in ('TEXT', 'FILE', 'URL'))),
    primary key (settings_id, mode)
);
create table exam_policies
(
    is_active   boolean      not null,
    created_at  timestamp(6) not null,
    created_by  bigint,
    tenant_id   bigint       not null,
    updated_at  timestamp(6) not null,
    updated_by  bigint,
    version     bigint       not null,
    id          uuid         not null,
    owner_scope varchar(20)  not null check ((owner_scope in ('PERSONAL', 'ORGANIZATION'))),
    status      varchar(20)  not null check ((status in ('ACTIVE', 'ARCHIVED'))),
    description varchar(500),
    name        varchar(255) not null,
    primary key (id)
);
create table exam_policy_rules
(
    is_active         boolean      not null,
    created_at        timestamp(6) not null,
    created_by        bigint,
    updated_at        timestamp(6) not null,
    updated_by        bigint,
    id                uuid         not null,
    policy_version_id uuid         not null,
    rule_type         varchar(30)  not null check ((rule_type in
                                                    ('ATTEMPT_LIMIT', 'RANDOMIZE_QUESTIONS', 'RANDOMIZE_OPTIONS',
                                                     'SCORING', 'LATE_ENTRY', 'REQUIRE_FULLSCREEN',
                                                     'MONITOR_TAB_SWITCH', 'HANDLE_VIOLATION', 'SCORE_VISIBILITY',
                                                     'ANSWER_VISIBILITY'))),
    config_json       text,
    primary key (id),
    constraint uk_policy_version_rule_type unique (policy_version_id, rule_type)
);
create table exam_policy_versions
(
    config_schema_version integer      not null,
    is_active             boolean      not null,
    revision_number       integer      not null,
    created_at            timestamp(6) not null,
    created_by            bigint,
    updated_at            timestamp(6) not null,
    updated_by            bigint,
    version               bigint       not null,
    id                    uuid         not null,
    policy_id             uuid         not null,
    state                 varchar(20)  not null check ((state in ('DRAFT', 'SEALED'))),
    primary key (id),
    constraint uk_policy_revision unique (policy_id, revision_number)
);
create table question_bank_tags
(
    bank_id uuid not null,
    tag_id  uuid not null,
    unique (bank_id, tag_id)
);
create table question_banks
(
    is_active     boolean                    not null,
    created_at    timestamp(6)               not null,
    created_by    bigint,
    lock_version  bigint                     not null,
    updated_at    timestamp(6)               not null,
    updated_by    bigint,
    id            uuid                       not null,
    question_type varchar(20) default 'QUIZ' not null check ((question_type in ('QUIZ', 'ESSAY', 'CODING'))),
    name          varchar(200)               not null,
    description   varchar(2000),
    difficulty    varchar(255) check ((difficulty in ('EASY', 'MEDIUM', 'HARD'))),
    status        varchar(255)               not null check ((status in ('ACTIVE', 'ARCHIVED'))),
    primary key (id)
);
create table question_options
(
    correct      boolean       not null,
    is_active    boolean       not null,
    order_index  integer       not null,
    created_at   timestamp(6)  not null,
    created_by   bigint,
    lock_version bigint        not null,
    updated_at   timestamp(6)  not null,
    updated_by   bigint,
    id           uuid          not null,
    revision_id  uuid          not null,
    content      varchar(2000) not null,
    primary key (id),
    unique (revision_id, order_index)
);
create table question_revisions
(
    estimated_duration_seconds integer,
    is_active                  boolean        not null,
    max_words                  integer,
    min_words                  integer,
    points                     numeric(8, 2)  not null,
    revision_number            integer        not null,
    created_at                 timestamp(6)   not null,
    created_by                 bigint,
    lock_version               bigint         not null,
    updated_at                 timestamp(6)   not null,
    updated_by                 bigint,
    id                         uuid           not null,
    question_id                uuid           not null,
    rubric_id                  uuid,
    content_format             varchar(20),
    answer                     varchar(2000),
    content                    varchar(10000) not null,
    explanation                varchar(10000),
    difficulty                 varchar(255) check ((difficulty in ('EASY', 'MEDIUM', 'HARD'))),
    quiz_type                  varchar(255) check ((quiz_type in ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE',
                                                                  'SHORT_ANSWER'))),
    search_text                text           not null,
    type                       varchar(255) check ((type in ('QUIZ', 'ESSAY', 'CODING'))),
    primary key (id),
    unique (question_id, revision_number)
);
create table question_tag_groups
(
    is_active       boolean      not null,
    created_at      timestamp(6) not null,
    created_by      bigint,
    lock_version    bigint       not null,
    updated_at      timestamp(6) not null,
    updated_by      bigint,
    id              uuid         not null,
    name            varchar(100) not null,
    normalized_name varchar(100) not null,
    category        varchar(255) not null check ((category in ('TECHNOLOGY', 'CONCEPT', 'COURSE', 'LEARNING_OUTCOME'))),
    status          varchar(255) not null check ((status in ('ACTIVE', 'ARCHIVED'))),
    primary key (id),
    unique (normalized_name)
);
create table question_tags
(
    is_active    boolean      not null,
    created_at   timestamp(6) not null,
    created_by   bigint,
    lock_version bigint       not null,
    updated_at   timestamp(6) not null,
    updated_by   bigint,
    group_id     uuid         not null,
    id           uuid         not null,
    name         varchar(50)  not null,
    status       varchar(255) not null check ((status in ('ACTIVE', 'ARCHIVED'))),
    primary key (id),
    unique (group_id, name)
);
create table rubric_criteria
(
    display_order     integer      not null,
    is_active         boolean      not null,
    max_score         numeric(4, 2),
    created_at        timestamp(6) not null,
    created_by        bigint,
    tenant_id         bigint       not null,
    updated_at        timestamp(6) not null,
    updated_by        bigint,
    id                uuid         not null,
    rubric_version_id uuid         not null,
    description       varchar(2000),
    name              varchar(255) not null,
    primary key (id)
);
create table rubric_versions
(
    is_active      boolean      not null,
    version_number integer      not null,
    created_at     timestamp(6) not null,
    created_by     bigint,
    tenant_id      bigint       not null,
    updated_at     timestamp(6) not null,
    updated_by     bigint,
    id             uuid         not null,
    rubric_id      uuid         not null,
    description    varchar(2000),
    title          varchar(255) not null,
    primary key (id),
    constraint uk_rubric_version_number unique (rubric_id, version_number)
);
create table rubrics
(
    is_active   boolean      not null,
    created_at  timestamp(6) not null,
    created_by  bigint,
    deleted_at  timestamp(6),
    tenant_id   bigint       not null,
    updated_at  timestamp(6) not null,
    updated_by  bigint,
    id          uuid         not null,
    description varchar(2000),
    title       varchar(255) not null,
    primary key (id)
);
create index IDXaaw1tumw7oyclx8eulqg6wmgk on bank_questions (bank_id, status, updated_at);
alter table if exists assessment_banks add constraint FKxlcc4iautppe52nueespsixu foreign key (assessment_id) references assessments;
alter table if exists assessment_policies add constraint FK9k74b5l0amtlyk1k6krkm7o51 foreign key (assessment_id) references assessments;
alter table if exists assessment_policies add constraint FK5box4v099df5hirhblaj57sop foreign key (policy_version_id) references exam_policy_versions;
alter table if exists assessment_questions add constraint FKljemcscn19ij7kysiqewaqp88 foreign key (assessment_id) references assessments;
alter table if exists assessment_questions add constraint FKqfror78eqb0mwtrwdfqf6f5ra foreign key (bank_id) references question_banks;
alter table if exists assessment_questions add constraint FKa749ii59cbus5k0cxg9ydu60e foreign key (question_id) references bank_questions;
alter table if exists assessment_questions add constraint FKjbxymj9vs3niflhs0xmyikkqv foreign key (revision_id) references question_revisions;
alter table if exists assessments add constraint FK4kbcb2x7nlbys293dd0vjysdm foreign key (category_id) references assessment_categories;
alter table if exists bank_questions add constraint FKfymftmur3xl1v1glibqcq8mu8 foreign key (bank_id) references question_banks;
alter table if exists coding_language_templates add constraint FKeds9yn3orn3o11nulxsuulnuq foreign key (settings_id) references coding_question_settings;
alter table if exists coding_question_settings add constraint FK3fx3r51xdif4k7c3m0l1wlror foreign key (revision_id) references question_revisions;
alter table if exists coding_test_cases add constraint FKam37wbd2c8heyc5uq5d1gtlak foreign key (settings_id) references coding_question_settings;
alter table if exists essay_allowed_file_extensions add constraint FKr4486roosixdrpey4xp36wn8r foreign key (settings_id) references essay_question_settings;
alter table if exists essay_question_settings add constraint FK8vbugl29552stin3j16fgt66v foreign key (revision_id) references question_revisions;
alter table if exists essay_submission_modes add constraint FK51dmd9v9vegxekqreh1hmmbgh foreign key (settings_id) references essay_question_settings;
alter table if exists exam_policy_rules add constraint FKi1llapufnbmb9ldrsiei1fbtp foreign key (policy_version_id) references exam_policy_versions;
alter table if exists exam_policy_versions add constraint FK8i22nr50eqbabu66392vftgd foreign key (policy_id) references exam_policies;
alter table if exists question_bank_tags add constraint FK8o7mwse81x0kx0n4hher72asl foreign key (tag_id) references question_tags;
alter table if exists question_bank_tags add constraint FKcj9koj4ct2nlqor6a8ao3035n foreign key (bank_id) references question_banks;
alter table if exists question_options add constraint FKj5h3co9al521xtlsiifsy05lq foreign key (revision_id) references question_revisions;
alter table if exists question_revisions add constraint FK4hxis5w48oci9rq4m1g50rgdk foreign key (question_id) references bank_questions;
alter table if exists question_tags add constraint FKeyu480agb4lj9qyue6xwr26ro foreign key (group_id) references question_tag_groups;
alter table if exists rubric_criteria add constraint FK5sl1kdhi451hkvlnkxgyrwbyb foreign key (rubric_version_id) references rubric_versions;
alter table if exists rubric_versions add constraint FKa5wu2anecsqii20jttxivvt7f foreign key (rubric_id) references rubrics;
