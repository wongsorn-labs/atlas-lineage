import { IsIn } from 'class-validator';

export class ConsentDto {
  @IsIn(['approve', 'deny'])
  action: 'approve' | 'deny';
}
