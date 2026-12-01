ALTER TABLE question_banks
    DROP COLUMN IF EXISTS difficulty;

ALTER TABLE question_banks
    DROP CONSTRAINT IF EXISTS uq_question_banks_normalized_name;

DROP INDEX IF EXISTS uq_question_banks_normalized_name;
