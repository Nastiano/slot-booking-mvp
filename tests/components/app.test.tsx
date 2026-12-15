import { QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LocalRepository } from '../../src/lib/repository.ts'
import { Root } from '../../src/Root.tsx'

function setup() {
  render(<Root repo={new LocalRepository(localStorage)} client={new QueryClient({ defaultOptions: { queries: { retry: false } } })} />)
  return userEvent.setup()
}

describe('Slot', () => {
  it('books a free time; the booking then shows as pending in the day view', async () => {
    const user = setup()
    await user.click(await screen.findByRole('radio', { name: /Extended session/ }))
    await user.click(screen.getByRole('button', { name: 'Request booking' }))
    expect(screen.getByText('Choose one of the free times.')).toBeTruthy()
    const firstTime = within(screen.getByRole('group', { name: 'Time' })).getAllByRole('button')[0]
    const time = firstTime.textContent!
    await user.click(firstTime)
    await user.type(screen.getByLabelText('Full name'), 'Ana Soto')
    await user.type(screen.getByLabelText('Email'), 'ana@example')
    await user.click(screen.getByRole('button', { name: 'Request booking' }))
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    await user.type(screen.getByLabelText('Email'), '.com')
    await user.click(screen.getByRole('button', { name: 'Request booking' }))
    expect(await screen.findByText('Booking requested', { selector: 'h2' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Open day view' }))
    const item = (await screen.findByText('Ana Soto')).closest('li') as HTMLElement
    expect(within(item).getByText(time)).toBeTruthy()
    expect(within(item).getByText('Pending')).toBeTruthy()
  })

  it('confirms and cancels from the day view', async () => {
    const user = setup()
    await user.click(await screen.findByRole('link', { name: 'Day view' }))
    expect(await screen.findAllByTestId('booking')).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: /^Confirm: Pablo Díaz/ }))
    const pablo = screen.getByText('Pablo Díaz').closest('li') as HTMLElement
    await waitFor(() => expect(within(pablo).getByText('Confirmed')).toBeTruthy())
    await user.click(within(pablo).getByRole('button', { name: /^Cancel:/ }))
    await user.click(within(pablo).getByRole('button', { name: 'Yes, cancel' }))
    await waitFor(() => expect(within(pablo).getByText('Cancelled')).toBeTruthy())
    expect(within(pablo).queryByRole('button')).toBeNull()
  })
})
