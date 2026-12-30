import { BadRequestException } from '@nestjs/common';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MAX_LENGTHS = {
  label: 30,
  color: 30,
  shortSlug: 5,
  size: 20,
  phone: 20,
  postalCode: 20,
  name: 50,
  sku: 50,
  city: 50,
  state: 50,
  country: 50,
  email: 100,
  password: 100,
  subject: 100,
  productName: 100,
  productSlug: 100,
  street: 150,
  imageUrl: 500,
  categoryDescription: 500,
  deliveryNotes: 500,
  reviewerName: 80,
  message: 2000,
  productDescription: 2000,
  reviewComment: 2000,
} as const;

export function requireText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new BadRequestException(`${field} must be ${maxLength} characters or fewer`);
  }
  return trimmed;
}

export function optionalText(
  value: unknown,
  field: string,
  maxLength: number,
  options?: { strictType?: boolean },
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    if (options?.strictType) {
      throw new BadRequestException(`${field} must be a string`);
    }
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new BadRequestException(`${field} must be ${maxLength} characters or fewer`);
  }
  return trimmed.length > 0 ? trimmed : null;
}

export function validateEmail(rawEmail: unknown, requiredMessage = 'Email is required'): string {
  if (typeof rawEmail !== 'string') {
    throw new BadRequestException(requiredMessage);
  }
  const email = rawEmail.trim().toLowerCase();
  if (!email) {
    throw new BadRequestException(requiredMessage);
  }
  if (email.length > MAX_LENGTHS.email) {
    throw new BadRequestException(`Email must be ${MAX_LENGTHS.email} characters or fewer`);
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw new BadRequestException('Invalid email format');
  }
  return email;
}

export function validatePassword(rawPassword: unknown, minLength = 8): string {
  if (typeof rawPassword !== 'string' || rawPassword.length < minLength) {
    throw new BadRequestException(`Password must be at least ${minLength} characters long`);
  }
  if (rawPassword.length > MAX_LENGTHS.password) {
    throw new BadRequestException(`Password must be ${MAX_LENGTHS.password} characters or fewer`);
  }
  return rawPassword;
}

export function parsePrice(raw: unknown, field = 'Price'): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new BadRequestException(`${field} must be a non-negative number`);
  }
  return num.toFixed(2);
}

export function parseStock(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) {
    throw new BadRequestException('Stock must be a non-negative integer');
  }
  return num;
}

export function parseDiscountPercent(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') {
    return 0;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 90) {
    throw new BadRequestException('Discount percent must be a whole number between 0 and 90');
  }
  return num;
}
