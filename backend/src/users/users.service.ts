import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Address, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateAddressDto, UpdateAddressDto, UpdateProfileDto } from './users.types.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        addresses: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.sanitizeProfile(user);
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const data: { name?: string | null; phone?: string | null } = {};
    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      data.name = trimmed.length > 0 ? trimmed : null;
    }
    if (dto.phone !== undefined) {
      const trimmed = dto.phone.trim();
      data.phone = trimmed.length > 0 ? trimmed : null;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: {
        addresses: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    return this.sanitizeProfile(updated);
  }

  listAddresses(userId: number): Promise<Address[]> {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAddress(userId: number, dto: CreateAddressDto): Promise<Address> {
    const label = this.requireText(dto?.label, 'Label');
    const fullName = this.requireText(dto?.fullName, 'Full name');
    const phone = this.requireText(dto?.phone, 'Phone');
    const street = this.requireText(dto?.street, 'Street');
    const city = this.requireText(dto?.city, 'City');
    const state = this.requireText(dto?.state, 'State');
    const postalCode = this.requireText(dto?.postalCode, 'Postal code');
    const country = dto?.country?.trim() || 'Nepal';

    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const shouldBeDefault = Boolean(dto?.isDefault) || existingCount === 0;

      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          label,
          fullName,
          phone,
          street,
          city,
          state,
          postalCode,
          country,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  async updateAddress(
    userId: number,
    addressId: number,
    dto: UpdateAddressDto,
  ): Promise<Address> {
    const existing = await this.prisma.address.findUnique({ where: { id: addressId } });
    if (!existing) {
      throw new NotFoundException('Address not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You do not own this address');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          label: dto.label !== undefined ? this.requireText(dto.label, 'Label') : undefined,
          fullName:
            dto.fullName !== undefined ? this.requireText(dto.fullName, 'Full name') : undefined,
          phone: dto.phone !== undefined ? this.requireText(dto.phone, 'Phone') : undefined,
          street: dto.street !== undefined ? this.requireText(dto.street, 'Street') : undefined,
          city: dto.city !== undefined ? this.requireText(dto.city, 'City') : undefined,
          state: dto.state !== undefined ? this.requireText(dto.state, 'State') : undefined,
          postalCode:
            dto.postalCode !== undefined
              ? this.requireText(dto.postalCode, 'Postal code')
              : undefined,
          country: dto.country !== undefined ? dto.country.trim() || 'Nepal' : undefined,
          isDefault: dto.isDefault,
        },
      });
    });
  }

  async deleteAddress(userId: number, addressId: number): Promise<{ deleted: true }> {
    const existing = await this.prisma.address.findUnique({ where: { id: addressId } });
    if (!existing) {
      throw new NotFoundException('Address not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You do not own this address');
    }

    await this.prisma.address.delete({ where: { id: addressId } });
    return { deleted: true };
  }

  private sanitizeProfile(user: User & { addresses: Address[] }) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      addresses: user.addresses,
    };
  }

  private requireText(value: unknown, field: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException(`${field} is required`);
    }
    return value.trim();
  }
}
