/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';

export interface ClauseAnalysis {
  clause_type: string;
  risk_level: 'green' | 'amber' | 'red';
  explanation: string;
  why_risky: string;
  suggested_change: string;
}

const SYSTEM_PROMPT = `You review clauses of residential rental agreements in India, from the tenant's point of view.
For the single clause given:
- Identify its type.
- Rate risk: green = fair/standard, amber = unusual or one-sided, red = seriously unfair or likely problematic.
- Explain in plain, simple English (max 2 sentences).
- If amber/red, say why it is risky and suggest a fairer wording. For green, use empty strings.
Rules: judge ONLY from the clause text. Do NOT cite any law or section numbers. If the clause is just parties/date/property details, use type "parties_property" and risk green.`;

const SCHEMA = {
  type: 'object',
  properties: {
    clause_type: {
      type: 'string',
      enum: [
        'parties_property', 'rent_payment', 'security_deposit', 'lock_in',
        'notice_period', 'eviction', 'rent_escalation', 'maintenance_repairs',
        'subletting', 'utilities', 'entry_inspection', 'termination_penalty',
        'registration_stamp', 'other',
      ],
    },
    risk_level: { type: 'string', enum: ['green', 'amber', 'red'] },
    explanation: { type: 'string' },
    why_risky: { type: 'string' },
    suggested_change: { type: 'string' },
  },
  required: ['clause_type', 'risk_level', 'explanation', 'why_risky', 'suggested_change'],
  additionalProperties: false,
};

@Injectable()
export class LlmService {
  private client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  private model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

  async analyzeClause(clauseText: string): Promise<ClauseAnalysis> {
    const res = await this.client.chat.completions.create({
      model: this.model,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: clauseText },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'clause_analysis', strict: true, schema: SCHEMA },
      },
    });
    return JSON.parse(res.choices[0].message.content!);
  }

  async isRentalAgreement(text: string): Promise<{ is_rental_agreement: boolean; reason: string }> {
  const res = await this.client.chat.completions.create({
    model: this.model,
    temperature: 0,
    messages: [
      {
        role: 'system',
        content:
          'Decide whether the document excerpt is a residential rental, lease or tenancy agreement (India). Judge only from the text. Give a one-sentence reason.',
      },
      { role: 'user', content: text.slice(0, 3000) },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'doc_check',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            is_rental_agreement: { type: 'boolean' },
            reason: { type: 'string' },
          },
          required: ['is_rental_agreement', 'reason'],
          additionalProperties: false,
        },
      },
    },
  });
  return JSON.parse(res.choices[0].message.content!);
}
}
