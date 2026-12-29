import { BadRequestException } from '@nestjs/common';
import {
  MAX_LENGTHS,
  optionalText,
  validateEmail,
  validatePassword,
} from '../../common/dto/validation.util.js';
import { Role } from '../../generated/prisma/enums.js';
import type { CreateUserDto, LoginDto, RegisterDto } from '../auth.types.js';

export function validateRegisterDto(dto: RegisterDto): {
  email: string;
  password: string;
  name: string | null;
} {
  return {
    email: validateEmail(dto?.email),
    password: validatePassword(dto?.password),
    name: optionalText(dto?.name, 'Name', MAX_LENGTHS.name),
  };
}

export function validateLoginDto(dto: LoginDto): { email: string; password: string } {
  const email = validateEmail(dto?.email);
  if (typeof dto?.password !== 'string' || dto.password.length === 0) {
    throw new BadRequestException('Password is required');
  }
  if (dto.password.length > MAX_LENGTHS.password) {
    throw new BadRequestException(`Password must be ${MAX_LENGTHS.password} characters or fewer`);
  }
  return { email, password: dto.password };
}

export function validateCreateUserDto(dto: CreateUserDto): {
  email: string;
  password: string;
  name: string | null;
  role: Role;
} {
  const role = dto?.role ?? Role.STAFF;
  if (!Object.values(Role).includes(role)) {
    throw new BadRequestException('Invalid role');
  }
  return {
    email: validateEmail(dto?.email),
    password: validatePassword(dto?.password),
    name: optionalText(dto?.name, 'Name', MAX_LENGTHS.name),
    role,
  };
}

export function validateUpdateUserDto(dto: {
  name?: string;
  role?: Role;
  isActive?: boolean;
}): {
  name: string | null | undefined;
  role: Role | undefined;
  isActive: boolean | undefined;
} {
  if (dto?.role !== undefined && !Object.values(Role).includes(dto.role)) {
    throw new BadRequestException('Invalid role');
  }
  if (dto?.isActive !== undefined && typeof dto.isActive !== 'boolean') {
    throw new BadRequestException('isActive must be a boolean');
  }
  return {
    name: dto?.name !== undefined ? optionalText(dto.name, 'Name', MAX_LENGTHS.name) : undefined,
    role: dto?.role,
    isActive: dto?.isActive,
  };
}
