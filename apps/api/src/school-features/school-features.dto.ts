import { ArrayMaxSize, IsArray, IsIn } from 'class-validator';
import { FEATURES, type SchoolFeature } from './school-features.js';

export class UpdateSchoolFeaturesDto {
  @IsArray({ message: 'disabled must be a list of features' })
  @ArrayMaxSize(FEATURES.length)
  @IsIn(FEATURES, { each: true, message: 'Unknown feature' })
  disabled!: SchoolFeature[];
}
