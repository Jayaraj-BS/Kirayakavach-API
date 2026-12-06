/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
import { BadRequestException, Injectable } from '@nestjs/common';
import { LlmService } from 'src/llm/llm.service';
const pdfParse = require('pdf-parse');

export interface Clause {
    id: number;
    label: string; // "Preamble" or the clause number
    text: string;
}

@Injectable()

export class ScannerService {
    constructor(private readonly llm: LlmService) { }

    async extract(buffer: Buffer) {
        const data = await pdfParse(buffer);
        const clauses = this.splitClauses(data.text);
        const analyzed = await this.analyze(clauses);
        const summary = {
            red: analyzed.filter((c) => c.analysis.risk_level === 'red').length,
            amber: analyzed.filter((c) => c.analysis.risk_level === 'amber').length,
            green: analyzed.filter((c) => c.analysis.risk_level === 'green').length,
        };
        const check = await this.llm.isRentalAgreement(data.text);
        if (!check.is_rental_agreement) {
            throw new BadRequestException(
                `This doesn't look like a residential rental agreement. ${check.reason}`,
            );
        }
        return { pages: data.numpages, summary, clauses: analyzed };
    }

    async analyze(clauses: Clause[]) {
        const results: any[] = [];
        const BATCH = 5; // limited parallelism to avoid rate limits
        for (let i = 0; i < clauses.length; i += BATCH) {
            const batch = clauses.slice(i, i + BATCH);
            const out = await Promise.all(
                batch.map(async (c) => ({ ...c, analysis: await this.llm.analyzeClause(c.text) })),
            );
            results.push(...out);
        }
        return results;
    }

    splitClauses(text: string): Clause[] {
        const normalized = text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ');

        // split before lines that start with "1." / "2)" / "Clause 3."
        let parts = normalized.split(/\n(?=\s*(?:clause\s+)?\d{1,2}[.)]\s)/i);

        // fallback: no numbering found, split on blank lines
        if (parts.length < 3) {
            parts = normalized.split(/\n\s*\n/);
        }

        return parts
            .map((p) => p.replace(/\s+/g, ' ').trim())
            .filter((p) => p.length > 25)
            .map((p, i) => {
                const m = p.match(/^(?:clause\s+)?(\d{1,2})[.)]\s/i);
                return {
                    id: i + 1,
                    label: m ? `Clause ${m[1]}` : i === 0 ? 'Preamble' : `Section ${i + 1}`,
                    text: p,
                };
            });
    }
}