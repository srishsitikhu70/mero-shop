import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ContactService, type ContactInquiryInput } from './contact.service.js';

@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  sendInquiry(@Body() body: ContactInquiryInput) {
    return this.contactService.sendInquiry(body);
  }
}
