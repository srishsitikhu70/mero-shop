import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { SettingsService } from '../settings/settings.service.js';

export interface ContactInquiryInput {
  name?: string;
  email?: string;
  productSlug?: string;
  subject?: string;
  message?: string;
}

export interface ContactInquiryResult {
  success: true;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
  ) {}

  async sendInquiry(input: ContactInquiryInput): Promise<ContactInquiryResult> {
    const name = input.name?.trim() ?? '';
    const email = input.email?.trim() ?? '';
    const productSlug = input.productSlug?.trim() ?? '';
    const subject = input.subject?.trim() ?? '';
    const message = input.message?.trim() ?? '';

    if (!name) {
      throw new BadRequestException('Your name is required');
    }
    if (!email || !EMAIL_PATTERN.test(email)) {
      throw new BadRequestException('A valid email address is required');
    }
    if (!subject) {
      throw new BadRequestException('Subject is required');
    }
    if (!message) {
      throw new BadRequestException('Message is required');
    }

    const smtpUser = this.configService.get<string>('SMTP_USER')?.trim();
    const smtpPass = this.configService.get<string>('SMTP_PASS')?.trim();

    if (!smtpUser || !smtpPass) {
      throw new ServiceUnavailableException('Email delivery is not configured on the server');
    }

    const smtpHost = this.configService.get<string>('SMTP_HOST')?.trim() || 'smtp.gmail.com';
    const rawPort = this.configService.get<string>('SMTP_PORT')?.trim();
    const smtpPort = rawPort ? Number.parseInt(rawPort, 10) : 465;
    const rawSecure = this.configService.get<string>('SMTP_SECURE')?.trim();
    const smtpSecure = rawSecure ? rawSecure === 'true' : smtpPort === 465;
    const toAddress = this.configService.get<string>('CONTACT_TO_EMAIL')?.trim() || smtpUser;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const { storeName } = await this.settingsService.getSettings();
    const safeStoreName = escapeHtml(storeName);

    const textBody = [
      `New ${storeName} Product Inquiry`,
      '-----------------------------',
      `Name: ${name}`,
      `Email: ${email}`,
      ...(productSlug ? [`Product: ${productSlug}`] : []),
      `Subject: ${subject}`,
      '',
      message,
    ].join('\n');

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeProduct = escapeHtml(productSlug);
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message).replaceAll('\n', '<br />');

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #09090b; color: #fafafa; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
        <div style="padding: 24px 28px; border-bottom: 1px solid #27272a;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #34d399; font-weight: 700;">${safeStoreName} Inquiry</p>
          <h2 style="margin: 8px 0 0; font-size: 20px; color: #fafafa;">${safeSubject}</h2>
        </div>
        <div style="padding: 24px 28px; background: #18181b;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #d4d4d8;">
            <tr>
              <td style="padding: 6px 0; color: #a1a1aa; width: 100px;">Name</td>
              <td style="padding: 6px 0; color: #fafafa; font-weight: 600;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #a1a1aa;">Email</td>
              <td style="padding: 6px 0;"><a href="mailto:${safeEmail}" style="color: #34d399; text-decoration: none;">${safeEmail}</a></td>
            </tr>
            ${
              safeProduct
                ? `<tr>
                    <td style="padding: 6px 0; color: #a1a1aa;">Product</td>
                    <td style="padding: 6px 0; color: #fafafa;">${safeProduct}</td>
                  </tr>`
                : ''
            }
          </table>
          <div style="margin-top: 20px; padding: 16px; border-radius: 12px; background: #09090b; border: 1px solid #27272a; font-size: 14px; line-height: 1.6; color: #e4e4e7;">
            ${safeMessage}
          </div>
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: `"${storeName.replaceAll('"', '')}" <${smtpUser}>`,
        to: toAddress,
        replyTo: `"${name.replaceAll('"', '')}" <${email}>`,
        subject: `[${storeName}] ${subject}`,
        text: textBody,
        html: htmlBody,
      });
    } catch (error) {
      this.logger.error(
        'Failed to send contact inquiry email',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException('Could not send your message right now. Please try again later.');
    }

    return {
      success: true,
      message: 'Your inquiry has been sent. We will get back to you soon.',
    };
  }
}
