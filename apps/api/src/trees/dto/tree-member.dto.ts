import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { TreeRole } from '@wongsorn-labs/atlas-lineage-shared';

const ROLES: TreeRole[] = ['owner', 'editor', 'viewer'];

export class InviteTreeMemberDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsIn(ROLES)
  role!: TreeRole;
}

export class UpdateTreeMemberDto {
  @IsIn(ROLES)
  role!: TreeRole;
}

export class AddTreeMemberDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsIn(ROLES)
  role!: TreeRole;
}
