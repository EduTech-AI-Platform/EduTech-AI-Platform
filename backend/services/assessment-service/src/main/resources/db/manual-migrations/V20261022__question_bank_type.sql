-- Assign one question type to each bank and backfill existing banks.
-- Review and split mixed-type banks before running this migration.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM bank_questions
        GROUP BY bank_id
        HAVING COUNT(DISTINCT type) > 1
    ) THEN
        RAISE EXCEPTION 'Some question banks contain multiple question types. Split those banks before applying this migration.';
    END IF;
END $$;

ALTER TABLE question_banks
    ADD COLUMN IF NOT EXISTS question_type varchar(20);

UPDATE question_banks bank
SET question_type = bank_question_types.question_type
FROM (
    SELECT bank_id, MIN(type) AS question_type
    FROM bank_questions
    GROUP BY bank_id
) bank_question_types
WHERE bank.id = bank_question_types.bank_id;

UPDATE question_banks
SET question_type = 'QUIZ'
WHERE question_type IS NULL;

ALTER TABLE question_banks
    ALTER COLUMN question_type SET DEFAULT 'QUIZ',
    ALTER COLUMN question_type SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'question_banks_question_type_check'
          AND conrelid = 'question_banks'::regclass
    ) THEN
        ALTER TABLE question_banks
            ADD CONSTRAINT question_banks_question_type_check
            CHECK (question_type IN ('QUIZ', 'ESSAY', 'CODING'));
    END IF;
END $$;
