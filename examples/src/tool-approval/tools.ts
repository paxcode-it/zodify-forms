import { z } from 'zod'

/**
 * A tool the way agent SDKs define one: a name, a description for the
 * model, and a Zod schema for the input.
 */
type Tool<Schema extends z.ZodType = z.ZodType> = {
  name: string
  description: string
  inputSchema: Schema
}

const refundTool = {
  name: 'refund_order',
  description:
    'Refunds an order, fully or in part, and optionally tells the customer.',
  inputSchema: z.object({
    orderId: z.string().meta({ label: 'Order ID' }),
    amount: z.number().positive().max(500, 'Refunds above 500 need a manager'),
    reason: z.enum(['damaged', 'late', 'other']),
    notify: z.discriminatedUnion('channel', [
      z.object({ channel: z.literal('none') }),
      z.object({ channel: z.literal('email'), address: z.email() }),
    ]),
  }),
} satisfies Tool

export type { Tool }
export { refundTool }
