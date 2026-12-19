/**
 * Human review of a tool call.
 *
 * A model proposes the arguments of a tool. Before the tool runs, a person
 * sees them in a form generated from the tool's input schema, corrects what
 * is wrong, and approves or rejects the call. The schema that told the model
 * what to produce is the same one that renders and validates the form, so
 * the tool can only run with arguments it accepts.
 */
import type { ReactNode } from 'react'
import type { ZodType, z } from 'zod'
import { useForm } from 'zodify-forms'
import type { Tool } from './tools'

type ToolApprovalProps<Schema extends ZodType> = {
  tool: Tool<Schema>
  /** The arguments the model proposed. They have not been validated. */
  input: unknown
  /** Called with arguments that passed the tool's schema. */
  onApprove: (input: z.output<Schema>) => void | Promise<void>
  onReject: () => void
}

function ToolApproval<Schema extends ZodType>({
  tool,
  input,
  onApprove,
  onReject,
}: ToolApprovalProps<Schema>): ReactNode {
  const form = useForm({
    schema: tool.inputSchema,
    // Whatever fits the schema is shown; the rest starts empty.
    defaultValues: input as never,
  })

  return (
    <section>
      <h3>{tool.name}</h3>
      <p>{tool.description}</p>
      <form.Root onSubmit={onApprove}>
        <form.Fields />
        <form.FormError />
        <form.Submit>Approve and run</form.Submit>
        <button type='button' onClick={onReject}>
          Reject
        </button>
      </form.Root>
    </section>
  )
}

export type { ToolApprovalProps }
export { ToolApproval }
