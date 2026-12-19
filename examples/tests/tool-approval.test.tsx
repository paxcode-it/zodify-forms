import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ToolApproval } from '../src/tool-approval/ToolApproval'
import { refundTool } from '../src/tool-approval/tools'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

/** What a model proposed to call the tool with. */
const proposed = {
  orderId: 'A-1042',
  amount: 250,
  reason: 'damaged',
  notify: { channel: 'email', address: 'jane@example.com' },
}

const setup = () => {
  const onApprove = vi.fn()
  const onReject = vi.fn()

  render(
    <ToolApproval
      tool={refundTool}
      input={proposed}
      onApprove={onApprove}
      onReject={onReject}
    />
  )

  return { onApprove, onReject, user: userEvent.setup() }
}

describe('ToolApproval', () => {
  it('shows the tool and the proposed arguments', () => {
    setup()

    expect(screen.getByRole('heading', { name: 'refund_order' })).toBeTruthy()
    expect(screen.getByText(refundTool.description)).toBeTruthy()
    expect(input('Order ID').value).toBe('A-1042')
    expect(input('Amount').value).toBe('250')
    expect(screen.getByLabelText<HTMLSelectElement>('Reason').value).toBe(
      'damaged'
    )
    expect(input('Address').value).toBe('jane@example.com')
  })

  it('runs the tool with the arguments the person corrected', async () => {
    const { onApprove, user } = setup()

    await user.clear(input('Amount'))
    await user.type(input('Amount'), '120')
    await user.selectOptions(screen.getByLabelText('Channel'), 'None')
    await user.click(screen.getByRole('button', { name: 'Approve and run' }))

    await waitFor(() => expect(onApprove).toHaveBeenCalledTimes(1))
    expect(onApprove).toHaveBeenCalledWith({
      orderId: 'A-1042',
      amount: 120,
      reason: 'damaged',
      notify: { channel: 'none' },
    })
  })

  it('does not run the tool with arguments the schema rejects', async () => {
    const { onApprove, user } = setup()

    await user.clear(input('Amount'))
    await user.type(input('Amount'), '9000')
    await user.click(screen.getByRole('button', { name: 'Approve and run' }))

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(
        'Refunds above 500 need a manager'
      )
    )
    expect(onApprove).not.toHaveBeenCalled()
  })

  it('asks for arguments the model left out', async () => {
    const onApprove = vi.fn()

    render(
      <ToolApproval
        tool={refundTool}
        input={{ ...proposed, orderId: null, amount: undefined }}
        onApprove={onApprove}
        onReject={() => {}}
      />
    )

    expect(input('Order ID').value).toBe('')
    expect(input('Amount').value).toBe('')

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Approve and run' }))

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    expect(onApprove).not.toHaveBeenCalled()
  })

  it('rejects the call', async () => {
    const { onApprove, onReject, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Reject' }))

    expect(onReject).toHaveBeenCalledTimes(1)
    expect(onApprove).not.toHaveBeenCalled()
  })
})
