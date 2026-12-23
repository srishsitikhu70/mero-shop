import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  let usersRepository: {
    findUserWithAddresses: ReturnType<typeof vi.fn>;
    updateUserProfile: ReturnType<typeof vi.fn>;
    findAddressesByUserId: ReturnType<typeof vi.fn>;
    findAddressById: ReturnType<typeof vi.fn>;
    createAddressWithDefault: ReturnType<typeof vi.fn>;
    updateAddressWithDefault: ReturnType<typeof vi.fn>;
    deleteAddressAndPromoteDefault: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    usersRepository = {
      findUserWithAddresses: vi.fn(),
      updateUserProfile: vi.fn(),
      findAddressesByUserId: vi.fn(),
      findAddressById: vi.fn(),
      createAddressWithDefault: vi.fn(),
      updateAddressWithDefault: vi.fn(),
      deleteAddressAndPromoteDefault: vi.fn(),
    };
    service = new UsersService(usersRepository as never);
  });

  it('delegates creating the first address to the repository', async () => {
    usersRepository.createAddressWithDefault.mockResolvedValue({ id: 1, isDefault: true });

    await service.createAddress(10, {
      label: 'Home',
      fullName: 'Alice',
      phone: '9800000000',
      street: '123 Main St',
      city: 'Kathmandu',
      state: 'Bagmati',
      postalCode: '44600',
    });

    expect(usersRepository.createAddressWithDefault).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        label: 'Home',
        city: 'Kathmandu',
        country: 'Nepal',
      }),
    );
  });

  it('forbids updating an address owned by another user', async () => {
    usersRepository.findAddressById.mockResolvedValue({ id: 5, userId: 99 });

    await expect(service.updateAddress(10, 5, { label: 'Work' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('throws NotFoundException when deleting a missing address', async () => {
    usersRepository.findAddressById.mockResolvedValue(null);

    await expect(service.deleteAddress(10, 999)).rejects.toThrow(NotFoundException);
  });
});
