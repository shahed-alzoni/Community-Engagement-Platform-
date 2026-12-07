import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { InitiativeDetailPage } from '../pages/InitiativeDetailPage'
import { InitiativeEditorPage } from '../pages/InitiativeEditorPage'
import { InitiativesPage } from '../pages/InitiativesPage'

vi.mock('../components/portal/PortalLayout', () => ({ PortalLayout: ({ children }) => <main>{children}</main> }))

const initiative = { id: 7, organization: 1, kind: 'project', phase: 'upcoming', title: 'Water workshop', description: 'Learn conservation', date: '2026-12-10', time: '10:30:00', end_date: '2026-12-10', end_time: '12:30:00', location: 'Damascus', organization_name: 'Water' }

beforeEach(() => { sessionStorage.setItem('qarib.accessToken', 'test-token') })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); sessionStorage.clear() })

it('combines organization, location and status filters with All defaults', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => [initiative,
    { ...initiative, id: 8, organization: 2, organization_name: 'Roads', title: 'Road workshop', location: 'Aleppo', phase: 'past' },
    { ...initiative, id: 9, title: 'Water event', location: 'Aleppo', phase: 'past' },
  ] })
  render(<MemoryRouter><InitiativesPage /></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  expect(screen.getAllByRole('option', { name: 'All' })).toHaveLength(3)
  fireEvent.change(screen.getByLabelText('Filter by Organization'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Filter by Location'), { target: { value: 'Aleppo' } })
  fireEvent.change(screen.getByLabelText('Filter by Status'), { target: { value: 'past' } })
  expect(screen.getByText('Water event')).toBeInTheDocument()
  expect(screen.queryByText('Water workshop')).not.toBeInTheDocument()
  expect(screen.queryByText('Road workshop')).not.toBeInTheDocument()
  expect(screen.queryByText('Date')).not.toBeInTheDocument()
})

it('lets a citizen rate an initiative with an optional comment', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => ({ ok: true, json: async () => options?.method === 'POST' ? { id: 8 } : { ...initiative, phase: 'past', rating_count: 0, average_rating: null, my_rating: null } }))
  render(<MemoryRouter initialEntries={['/citizen/initiatives/7']}><Routes><Route path="/citizen/initiatives/:initiativeId" element={<InitiativeDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  expect(screen.getByLabelText(/Additional Feedback/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Submit rating' }))
  expect(screen.getByText('Please choose a star rating first.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '4 stars' }))
  fireEvent.click(screen.getByRole('button', { name: 'Submit rating' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/initiatives/7/feedback/', expect.objectContaining({ method: 'POST', body: JSON.stringify({ rating: 4, text: '' }) })))
  expect(await screen.findByText('Thank you for rating this initiative!')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Submit rating' })).not.toBeInTheDocument()
})

it('does not offer rating before a confirmed end or after a saved rating', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => initiative })
  const { unmount } = render(<MemoryRouter initialEntries={['/citizen/initiatives/7']}><Routes><Route path="/citizen/initiatives/:initiativeId" element={<InitiativeDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Submit rating' })).not.toBeInTheDocument()
  unmount()
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...initiative, phase: 'past', my_rating: 5, rating_count: 1, average_rating: 5 }) })
  render(<MemoryRouter initialEntries={['/citizen/initiatives/7']}><Routes><Route path="/citizen/initiatives/:initiativeId" element={<InitiativeDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByLabelText('Your rating: 5 out of 5 stars')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Submit rating' })).not.toBeInTheDocument()
})

it('shows a citizen star rating and optional comment to the representative', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => ({
    ok: true,
    json: async () => String(url).endsWith('/feedback/')
      ? [{ id: 2, citizen_name: 'Sara', rating: 5, text: '', created_at: '2026-12-10T10:00:00Z' }]
      : initiative,
  }))
  render(<MemoryRouter initialEntries={['/representative/initiatives/7']}><Routes><Route path="/representative/initiatives/:initiativeId" element={<InitiativeDetailPage representative />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Sara')).toBeInTheDocument()
  expect(screen.getByLabelText('5 out of 5 stars')).toBeInTheDocument()
})

it('publishes an initiative from the representative form', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => initiative })
  render(<MemoryRouter initialEntries={['/representative/initiatives/new']}><Routes><Route path="/representative/initiatives/new" element={<InitiativeEditorPage />} /><Route path="/representative/initiatives/:initiativeId" element={<p>Saved</p>} /></Routes></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: initiative.title } })
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: initiative.description } })
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: initiative.date } })
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '10:30' } })
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: initiative.end_date } })
  fireEvent.change(screen.getByLabelText('End time'), { target: { value: '12:30' } })
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: initiative.location } })
  fireEvent.click(screen.getByRole('button', { name: 'Publish initiative' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/representative/initiatives/', expect.objectContaining({ method: 'POST' })))
  expect(await screen.findByText('Saved')).toBeInTheDocument()
})

it('offers photo sources and hides the cover picker after a photo is selected for a new initiative', () => {
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return 'blob:cover-preview' }
    static revokeObjectURL() {}
  })
  render(<MemoryRouter><InitiativeEditorPage /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Choose cover image' }))
  expect(screen.getByRole('button', { name: 'Take photo' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Choose from files' })).toBeInTheDocument()
  expect(screen.queryByText('Video')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Choose cover photo'), { target: { files: [new File(['photo'], 'cover.jpg', { type: 'image/jpeg' })] } })
  expect(screen.getByAltText('Selected cover preview')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Choose cover image' })).not.toBeInTheDocument()
})

it('shows all representative initiatives first, then filters by phase', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => [
    initiative,
    { ...initiative, id: 8, title: 'Active initiative', phase: 'ongoing' },
    { ...initiative, id: 9, title: 'Finished initiative', phase: 'past' },
  ] })
  render(<MemoryRouter><InitiativesPage representative /></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  expect(screen.getByText('Active initiative')).toBeInTheDocument()
  expect(screen.getByText('Finished initiative')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Upcoming' }))
  expect(screen.queryByText('Active initiative')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Ongoing' }))
  expect(screen.getByText('Active initiative')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Past' }))
  expect(screen.getByText('Finished initiative')).toBeInTheDocument()
})

it('asks for confirmation before deleting an initiative', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => initiative })
  render(<MemoryRouter initialEntries={['/representative/initiatives/7']}><Routes><Route path="/representative/initiatives/:initiativeId" element={<InitiativeDetailPage representative />} /><Route path="/representative/initiatives" element={<p>Initiatives list</p>} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(screen.getByRole('alertdialog', { name: 'Delete initiative?' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalledWith('/api/v1/representative/initiatives/7/', expect.objectContaining({ method: 'DELETE' }))
})
