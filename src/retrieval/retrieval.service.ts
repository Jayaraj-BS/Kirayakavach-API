/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';
import { createHash } from 'crypto';
import {
  existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync,
} from 'fs';
import { join } from 'path';

export interface LawChunk {
  source: string;
  section: string;
  content: string;
  embedding: number[];
}

@Injectable()
export class RetrievalService implements OnModuleInit {
  private readonly log = new Logger(RetrievalService.name);
  private openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  private chunks: LawChunk[] = [];
  private lawDir = join(process.cwd(), 'data', 'law');
  private cacheDir = join(process.cwd(), 'data', 'cache');
  private cacheFile = join(this.cacheDir, 'law-embeddings.json');

  async onModuleInit() {
    await this.ingestFolder();
  }

  private async embed(texts: string[]): Promise<number[][]> {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 100) {
      const res = await this.openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: texts.slice(i, i + 100),
      });
      out.push(...res.data.map((d) => d.embedding));
    }
    return out;
  }

  async ingestFolder() {
    if (!existsSync(this.lawDir)) {
      this.log.warn(`No law folder at ${this.lawDir}, retrieval disabled`);
      return { chunks: 0 };
    }

    const files = readdirSync(this.lawDir).filter((f) => f.endsWith('.txt'));
    const raw = files.map((f) => ({
      file: f,
      text: readFileSync(join(this.lawDir, f), 'utf8').replace(/\r\n/g, '\n'),
    }));

    // hash of all law text, so cache is reused only if files are unchanged
    const hash = createHash('sha256')
      .update(raw.map((r) => r.file + r.text).join('|'))
      .digest('hex');

    if (existsSync(this.cacheFile)) {
      const cached = JSON.parse(readFileSync(this.cacheFile, 'utf8'));
      if (cached.hash === hash) {
        this.chunks = cached.chunks;
        this.log.log(`Loaded ${this.chunks.length} law chunks from cache`);
        return { chunks: this.chunks.length, cached: true };
      }
    }

    const pending: Omit<LawChunk, 'embedding'>[] = [];
    for (const { file, text } of raw) {
      const parts = text
        .split(/\n(?=\s*\d{1,3}[A-Z]?\.\s)/)
        .map((p) => p.trim())
        .filter((p) => p.length > 40);
      parts.forEach((content, i) => {
        const num = content.match(/^(\d{1,3}[A-Z]?)\./)?.[1] ?? String(i + 1);
        pending.push({
          source: file.replace('.txt', ''),
          section: `Section ${num}`,
          content,
        });
      });
    }

    const vectors = await this.embed(pending.map((p) => p.content));
    this.chunks = pending.map((p, i) => ({ ...p, embedding: vectors[i] }));

    mkdirSync(this.cacheDir, { recursive: true });
    writeFileSync(this.cacheFile, JSON.stringify({ hash, chunks: this.chunks }));
    this.log.log(`Embedded and cached ${this.chunks.length} law chunks`);
    return { chunks: this.chunks.length, cached: false };
  }

  private cosine(a: number[], b: number[]) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  async search(query: string, k = 3) {
    if (!this.chunks.length) return [];
    const [qv] = await this.embed([query]);
    return this.chunks
      .map((c) => ({
        source: c.source,
        section: c.section,
        content: c.content,
        score: this.cosine(qv, c.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}