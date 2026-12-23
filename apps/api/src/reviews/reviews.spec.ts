import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ReviewsService } from './reviews.service.js';

describe('ReviewsService', () => {
  it('computes averageRating and totalReviews for a product', async () => {
    const reviewsRepository = {
      findActiveProductIdBySlug: vi.fn().mockResolvedValue({ id: 1 }),
      findReviewsByProductId: vi.fn().mockResolvedValue([
        { id: 1, rating: 5, comment: 'Great!', author: 'Alice' },
        { id: 2, rating: 4, comment: 'Good', author: 'Bob' },
      ]),
    };
    const service = new ReviewsService(reviewsRepository as never);
    const res = await service.listByProductSlug('tumbler');

    expect(res.totalReviews).toBe(2);
    expect(res.averageRating).toBe(4.5);
  });

  it('validates rating range and required comment/author', async () => {
    const reviewsRepository = {
      findActiveProductIdBySlug: vi.fn().mockResolvedValue({ id: 1 }),
      createReview: vi.fn(),
    };
    const service = new ReviewsService(reviewsRepository as never);

    await expect(
      service.createForProductSlug('tumbler', { author: 'Guest', rating: 6, comment: 'Nice' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.createForProductSlug('tumbler', { author: 'Guest', rating: 5, comment: '  ' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.createForProductSlug('tumbler', { rating: 5, comment: 'Great product' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFoundException when product does not exist', async () => {
    const reviewsRepository = {
      findActiveProductIdBySlug: vi.fn().mockResolvedValue(null),
    };
    const service = new ReviewsService(reviewsRepository as never);
    await expect(service.listByProductSlug('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
