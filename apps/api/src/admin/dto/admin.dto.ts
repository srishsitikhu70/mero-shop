import { BadRequestException } from '@nestjs/common';
import {
  MAX_LENGTHS,
  optionalText,
  parseDiscountPercent,
  parsePrice,
  parseStock,
  requireText,
} from '../../common/dto/validation.util.js';

export interface CreateAdminVariantDto {
  sku: string;
  name: string;
  size?: string;
  color?: string;
  imageUrl?: string;
  ImageUrl?: string;
  price: number | string;
  stock: number;
}

export interface CreateAdminProductDto {
  name: string;
  slug?: string;
  description: string;
  basePrice: number | string;
  discountPercent?: number | string;
  categoryId: number;
  images?: string[];
  isFeatured?: boolean;
  isFlashSale?: boolean;
  variants: CreateAdminVariantDto[];
}

export interface UpdateAdminProductDto {
  name?: string;
  description?: string;
  basePrice?: number | string;
  discountPercent?: number | string;
  categoryId?: number;
  isActive?: boolean;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  images?: string[];
}

export interface CreateAdminCategoryDto {
  name: string;
  description?: string;
  imageUrl?: string;
}

export interface UpdateAdminCategoryDto {
  name?: string;
  description?: string;
  imageUrl?: string;
}

export function validateCreateVariantDto(
  dto: CreateAdminVariantDto,
  fallbackPrice: number | string,
) {
  return {
    sku: requireText(dto?.sku, 'Variant SKU', MAX_LENGTHS.sku),
    name: requireText(dto?.name, 'Variant name', MAX_LENGTHS.name),
    size: optionalText(dto?.size, 'Size', MAX_LENGTHS.size),
    color: optionalText(dto?.color, 'Color', MAX_LENGTHS.color),
    ImageUrl:
      optionalText(dto?.imageUrl, 'Image URL', MAX_LENGTHS.imageUrl) ||
      optionalText(dto?.ImageUrl, 'Image URL', MAX_LENGTHS.imageUrl),
    price: parsePrice(dto?.price ?? fallbackPrice, 'Variant price'),
    stock: parseStock(dto?.stock),
  };
}

export function validateCreateProductDto(dto: CreateAdminProductDto) {
  const name = requireText(dto?.name, 'Product name', MAX_LENGTHS.productName);
  const description = requireText(dto?.description, 'Product description', MAX_LENGTHS.productDescription);
  const basePrice = parsePrice(dto?.basePrice, 'Base price');
  const categoryId = Number(dto?.categoryId);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new BadRequestException('Valid categoryId is required');
  }
  if (!Array.isArray(dto.variants) || dto.variants.length === 0) {
    throw new BadRequestException('At least one product variant is required');
  }

  const variants = dto.variants.map((v) => validateCreateVariantDto(v, dto.basePrice));
  const images = Array.isArray(dto.images)
    ? dto.images
        .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
        .map((url) => requireText(url, 'Image URL', MAX_LENGTHS.imageUrl))
    : [];

  const rawSlugInput = optionalText(dto?.slug, 'Short name (slug)', MAX_LENGTHS.shortSlug);
  if (rawSlugInput && !/^[a-z0-9-]+$/i.test(rawSlugInput)) {
    throw new BadRequestException('Short name (slug) can only contain letters, numbers, or hyphens');
  }

  return {
    name,
    description,
    basePrice,
    discountPercent: parseDiscountPercent(dto?.discountPercent),
    categoryId,
    images,
    isFeatured: Boolean(dto.isFeatured),
    isFlashSale: Boolean(dto.isFlashSale),
    variants,
    rawSlug: rawSlugInput ? rawSlugInput.toLowerCase() : name,
  };
}

export function validateUpdateProductDto(dto: UpdateAdminProductDto) {
  const name =
    dto?.name !== undefined ? requireText(dto.name, 'Product name', MAX_LENGTHS.productName) : undefined;
  const description =
    dto?.description !== undefined
      ? requireText(dto.description, 'Product description', MAX_LENGTHS.productDescription)
      : undefined;
  const basePrice = dto?.basePrice !== undefined ? parsePrice(dto.basePrice, 'Base price') : undefined;
  const discountPercent =
    dto?.discountPercent !== undefined ? parseDiscountPercent(dto.discountPercent) : undefined;

  let categoryId: number | undefined;
  if (dto?.categoryId !== undefined) {
    categoryId = Number(dto.categoryId);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw new BadRequestException('Valid categoryId is required');
    }
  }
  if (dto?.isActive !== undefined && typeof dto.isActive !== 'boolean') {
    throw new BadRequestException('isActive must be a boolean');
  }
  if (dto?.isFeatured !== undefined && typeof dto.isFeatured !== 'boolean') {
    throw new BadRequestException('isFeatured must be a boolean');
  }
  if (dto?.isFlashSale !== undefined && typeof dto.isFlashSale !== 'boolean') {
    throw new BadRequestException('isFlashSale must be a boolean');
  }

  const images =
    dto?.images !== undefined
      ? Array.isArray(dto.images)
        ? dto.images
            .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
            .map((url) => requireText(url, 'Image URL', MAX_LENGTHS.imageUrl))
        : (() => {
            throw new BadRequestException('images must be an array');
          })()
      : undefined;

  return {
    name,
    description,
    basePrice,
    discountPercent,
    categoryId,
    isActive: dto?.isActive,
    isFeatured: dto?.isFeatured,
    isFlashSale: dto?.isFlashSale,
    images,
  };
}

export function validateCreateCategoryDto(dto: CreateAdminCategoryDto) {
  return {
    name: requireText(dto?.name, 'Category name', MAX_LENGTHS.name),
    description: optionalText(dto?.description, 'Description', MAX_LENGTHS.categoryDescription),
    imageUrl: optionalText(dto?.imageUrl, 'Image URL', MAX_LENGTHS.imageUrl),
  };
}

export function validateUpdateCategoryDto(dto: UpdateAdminCategoryDto) {
  return {
    name: dto?.name !== undefined ? requireText(dto.name, 'Category name', MAX_LENGTHS.name) : undefined,
    description:
      dto?.description !== undefined
        ? optionalText(dto.description, 'Description', MAX_LENGTHS.categoryDescription)
        : undefined,
    imageUrl:
      dto?.imageUrl !== undefined
        ? optionalText(dto.imageUrl, 'Image URL', MAX_LENGTHS.imageUrl)
        : undefined,
  };
}
