import { z } from 'zod';

export const frankfurterSingleResponse = z.object({
  amount: z.number().optional(),
  base: z.string(),
  date: z.string(),
  rates: z.record(z.string(), z.number()),
});

export const frankfurterRangeResponse = z.object({
  amount: z.number().optional(),
  base: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  rates: z.record(z.string(), z.record(z.string(), z.number())),
});

export type FrankfurterSingleResponse = z.infer<typeof frankfurterSingleResponse>;
export type FrankfurterRangeResponse = z.infer<typeof frankfurterRangeResponse>;
