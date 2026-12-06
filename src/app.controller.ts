/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable prettier/prettier */
import { Body, Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  @Get()
  health() {
    return { status: 'ok', service: 'KirayaKavach API' };
  }
  constructor(private readonly appService: AppService) { }
}