import { IsString, IsNumber, IsOptional } from 'class-validator';

export class CreateUserDto {
    @IsString()
    name: string;

    @IsString()
    designation: string;

    @IsNumber()
    salary: number;
}

export class UpdateUserDto {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    designation?: string;

    @IsOptional()
    @IsNumber()
    salary?: number;
}