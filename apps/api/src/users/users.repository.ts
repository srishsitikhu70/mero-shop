import { Injectable } from '@nestjs/common';
import type { Address, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type UserWithAddresses = User & { addresses: Address[] };

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserWithAddresses(userId: number): Promise<UserWithAddresses | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        addresses: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
  }

  updateUserProfile(
    userId: number,
    data: { name?: string | null; phone?: string | null },
  ): Promise<UserWithAddresses> {
    return this.prisma.user.update({
      where: { id: userId },
      data,
      include: {
        addresses: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
  }

  findAddressesByUserId(userId: number): Promise<Address[]> {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findAddressById(addressId: number): Promise<Address | null> {
    return this.prisma.address.findUnique({ where: { id: addressId } });
  }

  createAddressWithDefault(
    userId: number,
    data: {
      label: string;
      fullName: string;
      phone: string;
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
      isDefault?: boolean;
    },
  ): Promise<Address> {
    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const shouldBeDefault = Boolean(data.isDefault) || existingCount === 0;

      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          label: data.label,
          fullName: data.fullName,
          phone: data.phone,
          street: data.street,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
          country: data.country,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  updateAddressWithDefault(
    userId: number,
    addressId: number,
    data: {
      label?: string;
      fullName?: string;
      phone?: string;
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
      isDefault?: boolean;
    },
  ): Promise<Address> {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data,
      });
    });
  }

  async deleteAddressAndPromoteDefault(
    userId: number,
    addressId: number,
    wasDefault: boolean,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id: addressId } });
      if (wasDefault) {
        const nextDefault = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
        if (nextDefault) {
          await tx.address.update({
            where: { id: nextDefault.id },
            data: { isDefault: true },
          });
        }
      }
    });
  }
}
