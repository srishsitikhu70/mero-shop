export interface UpdateProfileDto {
  name?: string;
  phone?: string;
}

export interface CreateAddressDto {
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isDefault?: boolean;
}

export type UpdateAddressDto = Partial<CreateAddressDto>;
