import { BadRequestException } from '@nestjs/common';
import { MAX_LENGTHS, optionalText, requireText, validateEmail } from '../../common/dto/validation.util.js';

export interface ContactInquiryInput {
  name?: string;
  email?: string;
  productSlug?: string;
  subject?: string;
  message?: string;
}

export interface ValidatedContactInquiry {
  name: string;
  email: string;
  productSlug: string;
  subject: string;
  message: string;
}

export function validateContactInquiryDto(input: ContactInquiryInput): ValidatedContactInquiry {
  const name = requireText(input?.name, 'Your name', MAX_LENGTHS.name);

  let email: string;
  try {
    email = validateEmail(input?.email, 'A valid email address is required');
  } catch {
    throw new BadRequestException('A valid email address is required');
  }

  const productSlug = optionalText(input?.productSlug, 'Product slug', MAX_LENGTHS.productSlug) ?? '';
  const subject = requireText(input?.subject, 'Subject', MAX_LENGTHS.subject);
  const message = requireText(input?.message, 'Message', MAX_LENGTHS.message);

  return { name, email, productSlug, subject, message };
}
