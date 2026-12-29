import { BadRequestException } from '@nestjs/common';
import { MAX_LENGTHS, requireText } from '../../common/dto/validation.util.js';

export interface CreateReviewDto {
  author?: string;
  rating: number;
  comment: string;
}

export function validateCreateReviewDto(
  dto: CreateReviewDto,
  authUser?: { name: string | null } | null,
): { author: string; rating: number; comment: string } {
  const rating = Number(dto?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new BadRequestException('Rating must be an integer between 1 and 5');
  }

  const comment = requireText(dto?.comment, 'Review comment', MAX_LENGTHS.reviewComment);
  const providedAuthor = typeof dto?.author === 'string' ? dto.author.trim() : '';
  const author = authUser ? authUser.name?.trim() || providedAuthor || 'Customer' : providedAuthor;

  if (!author) {
    throw new BadRequestException('Reviewer name is required');
  }
  if (author.length > MAX_LENGTHS.reviewerName) {
    throw new BadRequestException(`Reviewer name must be ${MAX_LENGTHS.reviewerName} characters or fewer`);
  }

  return { author, rating, comment };
}
