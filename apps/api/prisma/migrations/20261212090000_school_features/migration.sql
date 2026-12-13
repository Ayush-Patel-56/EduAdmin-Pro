-- Per-school feature controls: the optional tools a school's owner has turned off.
-- Additive only: a new enum and a column whose default (nothing turned off) is a
-- constant, so adding it doesn't rewrite the table. Every existing school keeps
-- every tool, and the previous API, which doesn't know the column, keeps working.
BEGIN;
SET LOCAL lock_timeout = '10s';

CREATE TYPE "SchoolFeature" AS ENUM ('CURRICULUM', 'RECRUITMENT', 'STUDENT_REPORTS', 'DAILY_REPORTS', 'STUDENT_RATINGS', 'FEES', 'TESTS', 'ATTENDANCE', 'FEEDBACK', 'COUNSELING', 'PTM_NOTES', 'MEETINGS', 'STUDY_MATERIAL');

ALTER TABLE "School" ADD COLUMN "disabledFeatures" "SchoolFeature"[] NOT NULL DEFAULT ARRAY[]::"SchoolFeature"[];

COMMIT;
