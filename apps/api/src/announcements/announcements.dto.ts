import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, ValidateIf } from 'class-validator';
import type { AnnouncementCategory } from '../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
// A message keeps its line breaks; runs of spaces and blank lines are tidied.
const multiline = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    : value;
const blankToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The types an admin picks from; CUSTOM comes with their own label. */
export const ANNOUNCEMENT_TYPES = ['GENERAL', 'HOLIDAY', 'MEETING', 'EXAM', 'EVENT', 'ACADEMIC', 'URGENT', 'CUSTOM'] as const satisfies readonly AnnouncementCategory[];
export const TITLE_MAX = 150;
export const BODY_MAX = 5000;
export const CUSTOM_TYPE_MAX = 40;

/** New Announcement / Edit Announcement (admins only). */
export class AnnouncementDto {
  @Transform(trim)
  @Matches(ISO_DATE, { message: 'Pick the announcement date' })
  date: string;

  @IsIn(ANNOUNCEMENT_TYPES, { message: 'Select the type of announcement' })
  category: AnnouncementCategory;

  /** Only for CUSTOM: the admin's own type, e.g. "Sports Day". */
  @Transform(trim)
  @ValidateIf((o: AnnouncementDto) => o.category === 'CUSTOM')
  @IsString({ message: 'Enter the custom type' })
  @IsNotEmpty({ message: 'Enter the custom type' })
  @MaxLength(CUSTOM_TYPE_MAX, { message: `Keep the custom type under ${CUSTOM_TYPE_MAX} characters` })
  customCategory?: string | null;

  @Transform(trim)
  @IsString({ message: 'Title is required' })
  @IsNotEmpty({ message: 'Title is required' })
  @MaxLength(TITLE_MAX, { message: `Keep the title under ${TITLE_MAX} characters` })
  title: string;

  @Transform(multiline)
  @IsString({ message: 'Write the announcement' })
  @IsNotEmpty({ message: 'Write the announcement' })
  @MaxLength(BODY_MAX, { message: `Keep the announcement under ${BODY_MAX} characters` })
  body: string;

  /** An uploaded PDF or image (ANNOUNCEMENT_ATTACHMENT); null removes it. */
  @Transform(blankToNull)
  @IsOptional()
  @IsUUID('4', { message: 'Upload the file again' })
  fileId?: string | null;
}

export class AnnouncementQuery {
  @Transform(blankToNull)
  @IsOptional()
  @IsIn(ANNOUNCEMENT_TYPES)
  category?: AnnouncementCategory | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
