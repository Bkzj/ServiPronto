import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><App /></QueryClientProvider>)
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('administrative access', () => {
  it('logs in and shows protected modules', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/login')) return { ok: true, json: async () => ({ accessToken: 'token', profile: { id: '1', email: 'admin@example.com', displayName: 'Agustina', role: 'ADMIN', status: 'ACTIVE' } }) }
      return { ok: true, json: async () => ({ modules: [{ key: 'jorge', name: 'Jorge', description: 'Gateway propio.', status: 'foundation' }] }) }
    })
    vi.stubGlobal('fetch', fetchMock)
    renderApp()
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'admin@example.com')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'secreto')
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('heading', { name: 'Buen día, Agustina' })).toBeInTheDocument()
    expect(await screen.findByText('Gateway propio.')).toBeInTheDocument()
  })

  it('does not reveal whether the email or password failed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    renderApp()
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'admin@example.com')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'incorrecta')
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El correo o la contraseña no son válidos.')
  })

  it('envía una decisión sobre la versión revisada y actualiza la bandeja', async () => {
    let pending = true
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      let data: unknown
      if (url.endsWith('/auth/login')) data = { accessToken: 'fixture', profile: { id: '1', email: 'admin@example.test', displayName: 'Admin' } }
      else if (url.endsWith('/decision')) {
        expect(JSON.parse(String(init?.body))).toEqual({ status: 'CHANGES_REQUIRED', presentationVersion: 2, reason: 'Aclarar cobertura' })
        pending = false
        data = {}
      } else if (url.endsWith('/provider-reviews')) data = { providers: pending ? [{ id: 'provider', presentations: [{
        version: 2, firstName: 'Ana', lastName: 'Paz', categoryName: 'Plomería', tasks: ['Canillas'], coverage: { city: 'Tandil' }, experience: '3 años', hourlyRate: '1200', indicativePrice: null,
      }] }] : [] }
      else data = { modules: [] }
      return { ok: true, json: async () => data }
    })
    vi.stubGlobal('fetch', fetchMock)
    renderApp()
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'admin@example.test')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'fixture')
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
    await userEvent.click(await screen.findByText('Ana Paz · Plomería'))
    await userEvent.selectOptions(screen.getByLabelText('Decisión'), 'CHANGES_REQUIRED')
    expect(screen.getByRole('button', { name: 'Confirmar decisión' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Motivo/), 'Aclarar cobertura')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar decisión' }))
    expect(await screen.findByText('No hay presentaciones pendientes.')).toBeInTheDocument()
  })
})
