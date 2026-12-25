import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import {
  CONTACT_CHANNEL_TYPES, CONTACT_LABEL_MAX, CONTACT_VALUE_MAX, type ContactChannelType,
} from '@wongsorn-labs/atlas-lineage-shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ContactChannelDto {
  @IsIn(CONTACT_CHANNEL_TYPES)
  type: ContactChannelType;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(CONTACT_VALUE_MAX)
  value: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(CONTACT_LABEL_MAX)
  label?: string | null;
}
