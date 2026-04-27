import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddMemberDto {
  @ApiProperty()
  @IsString()
  userId: string;

  @ApiPropertyOptional({ example: 'member', description: 'Role in team (member, lead, etc.)' })
  @IsString()
  @IsOptional()
  role?: string;
}
