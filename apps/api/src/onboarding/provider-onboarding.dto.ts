import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsNumber, IsObject, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';

const OptionalPresent = () => ValidateIf((_object, value: unknown) => value !== undefined);

export class ProviderCoverageDto {
  @IsString() @Matches(/\S/) @MaxLength(120) city!: string;
}

export class ProviderDraftDto {
  @OptionalPresent() @IsString() @Matches(/\S/) @MaxLength(120) firstName?: string;
  @OptionalPresent() @IsString() @Matches(/\S/) @MaxLength(120) lastName?: string;
  @OptionalPresent() @IsUUID() categoryId?: string;
  @OptionalPresent() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @IsString({ each: true }) @Matches(/\S/, { each: true }) @MaxLength(200, { each: true }) tasks?: string[];
  @OptionalPresent() @IsString() @MaxLength(2000) taskClarification?: string;
  @OptionalPresent() @IsString() @Matches(/\S/) @MaxLength(40) modality?: string;
  @OptionalPresent() @IsObject() @ValidateNested() @Type(() => ProviderCoverageDto) coverage?: ProviderCoverageDto;
  @OptionalPresent() @IsString() @Matches(/\S/) @MaxLength(2000) availability?: string;
  @OptionalPresent() @IsString() @Matches(/\S/) @MaxLength(2000) experience?: string;
  @OptionalPresent() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999.99) indicativePrice?: number;
  @OptionalPresent() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999.99) hourlyRate?: number;
  @OptionalPresent() @IsString() @MaxLength(2000) declaredCredential?: string;
}
