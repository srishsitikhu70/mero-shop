import { Injectable, NotFoundException } from '@nestjs/common';
import { type CreateReviewDto, validateCreateReviewDto } from './dto/reviews.dto.js';
import { ReviewsRepository } from './reviews.repository.js';

export type { CreateReviewDto };

@Injectable()
export class ReviewsService {
  constructor(private readonly reviewsRepository: ReviewsRepository) {}

  async listByProductSlug(slug: string) {
    const product = await this.reviewsRepository.findActiveProductIdBySlug(slug);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const reviews = await this.reviewsRepository.findReviewsByProductId(product.id);
    const totalReviews = reviews.length;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 0;

    return {
      reviews,
      totalReviews,
      averageRating,
    };
  }

  async createForProductSlug(
    slug: string,
    dto: CreateReviewDto,
    authUser?: { sub: number; name: string | null; email: string } | null,
  ) {
    const product = await this.reviewsRepository.findActiveProductIdBySlug(slug);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const { author, rating, comment } = validateCreateReviewDto(dto, authUser);

    return this.reviewsRepository.createReview({
      productId: product.id,
      userId: authUser?.sub ?? null,
      author,
      rating,
      comment,
    });
  }
}
