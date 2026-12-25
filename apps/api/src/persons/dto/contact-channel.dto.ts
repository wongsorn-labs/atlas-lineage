import { IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateBy, type ValidationArguments } from 'class-validator';
import { Transform } from 'class-transformer';
import {
  CONTACT_CHANNEL_TYPES, CONTACT_LABEL_MAX, CONTACT_VALUE_MAX, PROFILE_LINK_REQUIRED, hasRequiredLink, type ContactChannelType,
} from '@wongsorn-labs/atlas-lineage-shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ContactChannelDto {
  @IsIn(CONTACT_CHANNEL_TYPES)
  type: ContactChannelType;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(CONTACT_VALUE_MAX)
  @ValidateBy({
    name: 'profileLink',
    validator: {
      validate: (value: unknown, args?: ValidationArguments) =>
        typeof value === 'string' && hasRequiredLink({ type: (args?.object as ContactChannelDto).type, value }),
      defaultMessage: () => PROFILE_LINK_REQUIRED,
    },
  })
  value: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(CONTACT_LABEL_MAX)
  label?: string | null;
}
