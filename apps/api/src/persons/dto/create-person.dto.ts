import { ArrayMaxSize, IsArray, IsString, IsNumber, IsObject, IsOptional, IsIn, Matches, Min, Max, IsInt, IsPositive, MinLength, MaxLength, ValidateNested } from 'class-validator';
import { CONTACT_CHANNELS_MAX, JOB_TITLE_MAX, PHOTO_DATA_URL_PATTERN, PHOTO_MAX_CHARS } from '@wongsorn-labs/atlas-lineage-shared';
import { Type } from 'class-transformer';
import { ContactChannelDto } from './contact-channel.dto';

const GENDERS = ['male', 'female', 'unspecified'] as const;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export class CreatePersonDto {
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  treeId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  nickname: string;

  @IsOptional()
  @IsString()
  name?: string | null;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, string | number | null>;

  @IsOptional()
  @IsString()
  @MaxLength(JOB_TITLE_MAX)
  jobTitle?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CONTACT_CHANNELS_MAX)
  @ValidateNested({ each: true })
  @Type(() => ContactChannelDto)
  contactChannels?: ContactChannelDto[] | null;

  @IsOptional()
  @MaxLength(PHOTO_MAX_CHARS)
  @Matches(PHOTO_DATA_URL_PATTERN, { message: 'photo must be a jpeg, png or webp data URL' })
  photo?: string | null;

  @IsOptional()
  @IsIn(GENDERS)
  gender?: 'male' | 'female' | 'unspecified' | null;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  birthYear?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  @Type(() => Number)
  birthMonth?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  @Type(() => Number)
  birthDay?: number | null;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'birthTime must be in HH:MM format' })
  birthTime?: string | null;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  deathYear?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  @Type(() => Number)
  deathMonth?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  @Type(() => Number)
  deathDay?: number | null;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'deathTime must be in HH:MM format' })
  deathTime?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  birthLat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  birthLng?: number | null;

  @IsOptional()
  @IsString()
  birthPlace?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}
