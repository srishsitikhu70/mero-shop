import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Address } from '../generated/prisma/client.js';
import {
  validateCreateAddressDto,
  validateUpdateAddressDto,
  validateUpdateProfileDto,
} from './dto/users.dto.js';
import { UsersRepository, type UserWithAddresses } from './users.repository.js';
import type { CreateAddressDto, UpdateAddressDto, UpdateProfileDto } from './users.types.js';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getMe(userId: number) {
    const user = await this.usersRepository.findUserWithAddresses(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.sanitizeProfile(user);
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const data = validateUpdateProfileDto(dto);
    const updated = await this.usersRepository.updateUserProfile(userId, data);
    return this.sanitizeProfile(updated);
  }

  listAddresses(userId: number): Promise<Address[]> {
    return this.usersRepository.findAddressesByUserId(userId);
  }

  createAddress(userId: number, dto: CreateAddressDto): Promise<Address> {
    const data = validateCreateAddressDto(dto);
    return this.usersRepository.createAddressWithDefault(userId, data);
  }

  async updateAddress(
    userId: number,
    addressId: number,
    dto: UpdateAddressDto,
  ): Promise<Address> {
    const existing = await this.usersRepository.findAddressById(addressId);
    if (!existing) {
      throw new NotFoundException('Address not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You do not own this address');
    }

    const data = validateUpdateAddressDto(dto);
    return this.usersRepository.updateAddressWithDefault(userId, addressId, data);
  }

  async deleteAddress(userId: number, addressId: number): Promise<{ deleted: true }> {
    const existing = await this.usersRepository.findAddressById(addressId);
    if (!existing) {
      throw new NotFoundException('Address not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You do not own this address');
    }

    await this.usersRepository.deleteAddressAndPromoteDefault(
      userId,
      addressId,
      existing.isDefault,
    );
    return { deleted: true };
  }

  private sanitizeProfile(user: UserWithAddresses) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      ImageUrl: user.ImageUrl ?? null,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      addresses: user.addresses,
    };
  }
}
