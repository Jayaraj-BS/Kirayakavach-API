/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable prettier/prettier */
import { Body, Controller, Get, Post, HttpException, HttpStatus } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  @Get()
  health() {
    return { status: 'ok', service: 'KirayaKavach API' };
  }
  constructor(private readonly appService: AppService) { }

  @Post('chat')
  async chat(@Body() body: { message: string }) {
    if (!body.message || body.message.trim() === '') {
      throw new HttpException('Message cannot be empty', HttpStatus.BAD_REQUEST);
    }
    const reply = await this.appService.getResponse(body.message.trim());
    return { reply };
  }
}