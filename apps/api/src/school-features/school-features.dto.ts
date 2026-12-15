import { ArrayMaxSize, IsArray, IsIn } from 'class-validator';
import { FEATURES, type SchoolFeature } from './school-features.js';

export class UpdateSchoolFeaturesDto {
  // class-validator reports the bottom decorator first, so the "not a list" message
  // goes last: {"disabled":"FEES"} and {} get it instead of a size or "Unknown feature".
  @IsIn(FEATURES, { each: true, message: 'Unknown feature' })
  @ArrayMaxSize(FEATURES.length)
  @IsArray({ message: 'disabled must be a list of features' })
  disabled!: SchoolFeature[];
}
