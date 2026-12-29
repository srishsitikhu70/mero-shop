import { MAX_LENGTHS, optionalText, requireText } from '../../common/dto/validation.util.js';
import type { CreateAddressDto, UpdateAddressDto, UpdateProfileDto } from '../users.types.js';

export function validateUpdateProfileDto(dto: UpdateProfileDto): {
  name?: string | null;
  phone?: string | null;
} {
  const data: { name?: string | null; phone?: string | null } = {};
  if (dto?.name !== undefined) {
    data.name = optionalText(dto.name, 'Name', MAX_LENGTHS.name, { strictType: true });
  }
  if (dto?.phone !== undefined) {
    data.phone = optionalText(dto.phone, 'Phone', MAX_LENGTHS.phone, { strictType: true });
  }
  return data;
}

export function validateCreateAddressDto(dto: CreateAddressDto) {
  return {
    label: requireText(dto?.label, 'Label', MAX_LENGTHS.label),
    fullName: requireText(dto?.fullName, 'Full name', MAX_LENGTHS.name),
    phone: requireText(dto?.phone, 'Phone number', MAX_LENGTHS.phone),
    street: requireText(dto?.street, 'Street address', MAX_LENGTHS.street),
    city: requireText(dto?.city, 'City', MAX_LENGTHS.city),
    state: requireText(dto?.state, 'State / Province', MAX_LENGTHS.state),
    postalCode: requireText(dto?.postalCode, 'Postal code', MAX_LENGTHS.postalCode),
    country: optionalText(dto?.country, 'Country', MAX_LENGTHS.country, { strictType: true }) || 'Nepal',
    isDefault: dto?.isDefault,
  };
}

export function validateUpdateAddressDto(dto: UpdateAddressDto) {
  return {
    label: dto.label !== undefined ? requireText(dto.label, 'Label', MAX_LENGTHS.label) : undefined,
    fullName:
      dto.fullName !== undefined ? requireText(dto.fullName, 'Full name', MAX_LENGTHS.name) : undefined,
    phone:
      dto.phone !== undefined ? requireText(dto.phone, 'Phone number', MAX_LENGTHS.phone) : undefined,
    street:
      dto.street !== undefined
        ? requireText(dto.street, 'Street address', MAX_LENGTHS.street)
        : undefined,
    city: dto.city !== undefined ? requireText(dto.city, 'City', MAX_LENGTHS.city) : undefined,
    state:
      dto.state !== undefined
        ? requireText(dto.state, 'State / Province', MAX_LENGTHS.state)
        : undefined,
    postalCode:
      dto.postalCode !== undefined
        ? requireText(dto.postalCode, 'Postal code', MAX_LENGTHS.postalCode)
        : undefined,
    country:
      dto?.country !== undefined
        ? optionalText(dto.country, 'Country', MAX_LENGTHS.country, { strictType: true }) || 'Nepal'
        : undefined,
    isDefault: dto.isDefault,
  };
}
