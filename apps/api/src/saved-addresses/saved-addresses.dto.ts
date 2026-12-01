import { IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

export class SavedAddressDto {
  @IsString() @Matches(/\S/) @MaxLength(80) label!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) street!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) number!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) city!: string;
  @ValidateIf((_object, value: unknown) => value !== undefined) @IsString() @MaxLength(500) instructions?: string;
}
