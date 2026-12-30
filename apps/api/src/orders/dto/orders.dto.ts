import { BadRequestException } from '@nestjs/common';
import { MAX_LENGTHS, optionalText, requireText } from '../../common/dto/validation.util.js';
import type { PaymentMethod } from '../../generated/prisma/enums.js';

export interface ShippingAddressInput {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface CheckoutDto {
  addressId?: number;
  shippingAddress?: ShippingAddressInput;
  deliveryNotes?: string;
  paymentMethod?: PaymentMethod;
  voucherCode?: string;
}

export interface GuestCheckoutItemDto {
  variantId: number;
  quantity: number;
}

export interface GuestCheckoutDto {
  items: GuestCheckoutItemDto[];
  shippingAddress: ShippingAddressInput;
  deliveryNotes?: string;
  paymentMethod?: PaymentMethod;
}

export function validateShippingAddressDto(addr?: ShippingAddressInput): ShippingAddressInput {
  if (!addr || typeof addr !== 'object') {
    throw new BadRequestException('Shipping address details are required');
  }

  return {
    fullName: requireText(addr.fullName, 'Full name', MAX_LENGTHS.name),
    phone: requireText(addr.phone, 'Phone number', MAX_LENGTHS.phone),
    street: requireText(addr.street, 'Street address', MAX_LENGTHS.street),
    city: requireText(addr.city, 'City', MAX_LENGTHS.city),
    state: requireText(addr.state, 'State / Province', MAX_LENGTHS.state),
    postalCode: requireText(addr.postalCode, 'Postal code', MAX_LENGTHS.postalCode),
    country: optionalText(addr.country, 'Country', MAX_LENGTHS.country) || 'Nepal',
  };
}

export function validateDeliveryNotes(rawNotes: unknown): string | null {
  return optionalText(rawNotes, 'Delivery notes', MAX_LENGTHS.deliveryNotes);
}

export function validateGuestCheckoutItems(items: unknown): Map<number, number> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new BadRequestException('Your cart is empty');
  }

  const mergedQuantities = new Map<number, number>();
  for (const item of items) {
    const variantId = Number((item as GuestCheckoutItemDto)?.variantId);
    const quantity = Number((item as GuestCheckoutItemDto)?.quantity);
    if (!Number.isInteger(variantId) || variantId <= 0) {
      throw new BadRequestException('Invalid product variant');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new BadRequestException('Quantity must be a positive integer');
    }
    mergedQuantities.set(variantId, (mergedQuantities.get(variantId) ?? 0) + quantity);
  }

  return mergedQuantities;
}
