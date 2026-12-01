-- Store the official content types separately while retaining assessments.type
-- as a single-type summary (or MIXED for assessments with multiple types).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM assessments WHERE type = 'MIXED') THEN
        RAISE EXCEPTION 'Cannot backfill existing MIXED assessments without their original content type list.';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS assessment_content_types (
    assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    type_order integer NOT NULL,
    content_type varchar(20) NOT NULL,
    CONSTRAINT assessment_content_types_pkey PRIMARY KEY (assessment_id, type_order),
    CONSTRAINT assessment_content_types_unique_type UNIQUE (assessment_id, content_type),
    CONSTRAINT assessment_content_types_value_check
        CHECK (content_type IN ('QUIZ', 'ESSAY', 'FILE_UPLOAD', 'URL', 'CODING'))
);

INSERT INTO assessment_content_types (assessment_id, type_order, content_type)
SELECT id, 0, type
FROM assessments
ON CONFLICT DO NOTHING;
