import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { SettingsService } from '../settings/settings.service.js';
import { ContactService } from './contact.service.js';

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(),
  },
}));

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

function makeSettings(storeName = 'Mero Shop'): SettingsService {
  return {
    getSettings: vi.fn().mockResolvedValue({
      storeName,
      storeDescription: 'Store description',
      logoUrl: null,
      updatedAt: null,
    }),
  } as unknown as SettingsService;
}

describe('ContactService', () => {
  const sendMailMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(nodemailer.createTransport).mockReturnValue({
      sendMail: sendMailMock,
    } as unknown as ReturnType<typeof nodemailer.createTransport>);
  });

  it('throws BadRequestException for invalid input', async () => {
    const service = new ContactService(makeConfig({}), makeSettings());
    await expect(
      service.sendInquiry({ name: '', email: 'a@b.com', subject: 'Hi', message: 'Hello' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.sendInquiry({ name: 'A', email: 'not-an-email', subject: 'Hi', message: 'Hello' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ServiceUnavailableException when SMTP credentials are missing', async () => {
    const service = new ContactService(makeConfig({}), makeSettings());
    await expect(
      service.sendInquiry({
        name: 'Ram',
        email: 'ram@example.com',
        subject: 'Stock question',
        message: 'Is this in stock?',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('sends an inquiry email using nodemailer', async () => {
    sendMailMock.mockResolvedValue({ messageId: '123' });
    const service = new ContactService(
      makeConfig({
        SMTP_USER: 'store@example.com',
        SMTP_PASS: 'app-password',
      }),
      makeSettings(),
    );

    const result = await service.sendInquiry({
      name: 'Ram',
      email: 'ram@example.com',
      productSlug: 'classic-tee',
      subject: 'Sizing help',
      message: 'Do you have size L?',
    });

    expect(result.success).toBe(true);
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: 'store@example.com',
        pass: 'app-password',
      },
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mailArgs = sendMailMock.mock.calls[0][0] as {
      to: string;
      subject: string;
      html: string;
    };
    expect(mailArgs.to).toBe('store@example.com');
    expect(mailArgs.subject).toBe('[Mero Shop] Sizing help');
    expect(mailArgs.html).toContain('classic-tee');
  });

  it('throws InternalServerErrorException when sendMail fails', async () => {
    sendMailMock.mockRejectedValue(new Error('SMTP connection refused'));
    const service = new ContactService(
      makeConfig({
        SMTP_USER: 'store@example.com',
        SMTP_PASS: 'app-password',
      }),
      makeSettings(),
    );

    await expect(
      service.sendInquiry({
        name: 'Ram',
        email: 'ram@example.com',
        subject: 'Sizing help',
        message: 'Do you have size L?',
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
