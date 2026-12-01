import { Type } from 'class-transformer';
import { IsIn, IsObject, IsString, IsUUID, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';

const Optional = () => ValidateIf((_object, value: unknown) => value !== undefined);

export class RequestAddressDto {
  @IsString() @Matches(/\S/) @MaxLength(120) street!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) number!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) city!: string;
}
export class CreateServiceRequestDto {
  @IsUUID() categoryId!: string;
  @IsString() @Matches(/\S/) @MaxLength(2000) description!: string;
  @IsIn(['URGENT', 'SCHEDULED']) timing!: 'URGENT' | 'SCHEDULED';
  @IsIn(['AT_HOME', 'ONLINE']) modality!: 'AT_HOME' | 'ONLINE';
  @Optional() @IsString() @MaxLength(40) scheduledStart?: string;
  @Optional() @IsString() @MaxLength(40) scheduledEnd?: string;
  @Optional() @IsString() @MaxLength(100) timeZone?: string;
  @Optional() @IsObject() @ValidateNested() @Type(() => RequestAddressDto) address?: RequestAddressDto;
  @Optional() @IsUUID() savedAddressId?: string;
  @Optional() @IsString() @MaxLength(500) arrivalInstructions?: string;
  @Optional() @IsString() @Matches(/\S/) @MaxLength(120) recipientName?: string;
  @Optional() @IsString() @Matches(/\S/) @MaxLength(120) recipientContact?: string;
}
