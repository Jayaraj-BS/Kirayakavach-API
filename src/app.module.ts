/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable prettier/prettier */
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ScannerController } from './scanner/scanner.controller';
import { ScannerService } from './scanner/scanner.service';
import { LlmController } from './llm/llm.controller';
import { LlmService } from './llm/llm.service';
import { RetrievalController } from './retrieval/retrieval.controller';
import { RetrievalService } from './retrieval/retrieval.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [AppController, ScannerController, LlmController, RetrievalController],
  providers: [AppService, ScannerService, LlmService, RetrievalService],
})
export class AppModule {}