import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { InitiativeDetailPage } from '../pages/InitiativeDetailPage'
import { InitiativeEditorPage } from '../pages/InitiativeEditorPage'
import { InitiativesPage } from '../pages/InitiativesPage'

vi.mock('../components/portal/PortalLayout', () => ({ PortalLayout: ({ children }) => <main>{children}</main> }))

const initiative = { id: 7, kind: 'event', title: 'Water workshop', description: 'Learn conservation', date: '2026-12-10', time: '10:30:00', location: 'Damascus', organization_name: 'Water' }

beforeEach(() => { sessionStorage.setItem('qarib.accessToken', 'test-token') })
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear() })

it('lists and filters citizen initiatives by date and location', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => [initiative] })
  render(<MemoryRouter><InitiativesPage /></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  fireEvent.change(screen.getByPlaceholderText('Search by area'), { target: { value: 'Damascus' } })
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/initiatives/?location=Damascus', expect.any(Object)))
})

it('lets a citizen send written feedback to the selected initiative', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => ({ ok: true, json: async () => options?.method === 'POST' ? { id: 8 } : initiative }))
  render(<MemoryRouter initialEntries={['/citizen/initiatives/7']}><Routes><Route path="/citizen/initiatives/:initiativeId" element={<InitiativeDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Water workshop')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Your feedback'), { target: { value: 'Useful event' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/initiatives/7/feedback/', expect.objectContaining({ method: 'POST', body: JSON.stringify({ text: 'Useful event' }) })))
  expect(await screen.findByText('Thank you for your feedback!')).toBeInTheDocument()
})

it('publishes an initiative from the representative form', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => initiative })
  render(<MemoryRouter initialEntries={['/representative/initiatives/new']}><Routes><Route path="/representative/initiatives/new" element={<InitiativeEditorPage />} /><Route path="/representative/initiatives/:initiativeId" element={<p>Saved</p>} /></Routes></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: initiative.title } })
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: initiative.description } })
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: initiative.date } })
  fireEvent.change(screen.getByLabelText('Time'), { target: { value: '10:30' } })
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: initiative.location } })
  fireEvent.click(screen.getByRole('button', { name: 'Publish initiative' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/representative/initiatives/', expect.objectContaining({ method: 'POST' })))
  expect(await screen.findByText('Saved')).toBeInTheDocument()
})
