import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
    address: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      user: { findUnique: vi.fn(), update: vi.fn() },
      address: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        count: vi.fn(),
        updateMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };
    service = new UsersService(prisma as never);
  });

  it('sets the first created address as default', async () => {
    prisma.address.count.mockResolvedValue(0);
    prisma.address.create.mockResolvedValue({ id: 1, isDefault: true });

    await service.createAddress(10, {
      label: 'Home',
      fullName: 'Alice',
      phone: '9800000000',
      street: '123 Main St',
      city: 'Kathmandu',
      state: 'Bagmati',
      postalCode: '44600',
    });

    expect(prisma.address.updateMany).toHaveBeenCalled();
    expect(prisma.address.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 10, isDefault: true }),
      }),
    );
  });

  it('forbids updating an address owned by another user', async () => {
    prisma.address.findUnique.mockResolvedValue({ id: 5, userId: 99 });

    await expect(service.updateAddress(10, 5, { label: 'Work' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('throws NotFoundException when deleting a missing address', async () => {
    prisma.address.findUnique.mockResolvedValue(null);

    await expect(service.deleteAddress(10, 999)).rejects.toThrow(NotFoundException);
  });
});
