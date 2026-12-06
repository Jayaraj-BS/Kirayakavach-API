/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
import { Controller, Get, Post, Query } from '@nestjs/common';
import { RetrievalService } from './retrieval.service';

@Controller('retrieval')
export class RetrievalController {
  constructor(private readonly r: RetrievalService) {}

  @Post('ingest') ingest() { return this.r.ingestFolder(); }

  @Get('search') search(@Query('q') q: string) { return this.r.search(q); }
}
