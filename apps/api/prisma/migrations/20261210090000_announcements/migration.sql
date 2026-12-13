-- Announcements: admins write them, teachers read them. Each has the day it is
-- about, a type (four new ones, including CUSTOM with the admin's own label)
-- and an optional PDF or image. Existing rows get their date from when they
-- were created (India time) and keep their type.
--
-- ADD VALUE runs inside the transaction (PostgreSQL 12+); nothing here uses
-- the new values, the check compares the type as text.
BEGIN;
SET LOCAL lock_timeout = '10s';

ALTER TYPE "AnnouncementCategory" ADD VALUE 'HOLIDAY';
ALTER TYPE "AnnouncementCategory" ADD VALUE 'MEETING';
ALTER TYPE "AnnouncementCategory" ADD VALUE 'EXAM';
ALTER TYPE "AnnouncementCategory" ADD VALUE 'CUSTOM';
ALTER TYPE "FilePurpose" ADD VALUE 'ANNOUNCEMENT_ATTACHMENT';

ALTER TABLE "Announcement"
  ADD COLUMN "customCategory" TEXT,
  ADD COLUMN "date" DATE,
  ADD COLUMN "fileId" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "Announcement" SET "date" = ("createdAt" AT TIME ZONE 'Asia/Kolkata')::date, "updatedAt" = "createdAt";
ALTER TABLE "Announcement" ALTER COLUMN "date" SET NOT NULL;
-- Today in India by default, so the previous API (which doesn't send a date)
-- can still insert, e.g. the welcome announcement when a school is created.
ALTER TABLE "Announcement" ALTER COLUMN "date" SET DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date);

CREATE UNIQUE INDEX "Announcement_fileId_key" ON "Announcement"("fileId");
CREATE INDEX "Announcement_schoolId_date_idx" ON "Announcement"("schoolId", "date");

ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_fileId_schoolId_fkey" FOREIGN KEY ("fileId", "schoolId") REFERENCES "FileObject"("id", "schoolId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- A custom label exactly when the type is CUSTOM, 1 to 40 characters.
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_custom_category_check" CHECK (
  ("category"::text = 'CUSTOM') = ("customCategory" IS NOT NULL)
  AND ("customCategory" IS NULL OR char_length(btrim("customCategory")) BETWEEN 1 AND 40)
);
-- Every announcement says something.
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_title_check" CHECK (char_length(btrim("title")) BETWEEN 1 AND 200);

COMMIT;
