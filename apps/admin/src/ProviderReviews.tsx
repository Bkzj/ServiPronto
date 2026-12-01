import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiRequest } from './api/client'

type Presentation = {
  version: number
  firstName: string
  lastName: string
  categoryName: string
  tasks: string[]
  coverage: { city?: string }
  modality: string
  availability: string
  experience: string
  hourlyRate: string | null
  indicativePrice: string | null
  declaredCredential: string | null
}
type Pending = { id: string; presentations: Presentation[] }
type Outcome = 'APPROVED' | 'CHANGES_REQUIRED' | 'REJECTED'

function Review({ item, token, refresh }: { item: Pending; token: string; refresh: () => void }) {
  const [reason, setReason] = useState('')
  const [outcome, setOutcome] = useState<Outcome>('APPROVED')
  const p = item.presentations[0]
  const decision = useMutation({
    mutationFn: () => apiRequest(`/admin/provider-reviews/${item.id}/decision`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: outcome, presentationVersion: p.version, reason: reason.trim() || undefined }),
    }),
    onSuccess: refresh,
  })
  if (!p) return <p>La presentación está incompleta.</p>
  return <details className="provider-review">
    <summary>{p.firstName} {p.lastName} · {p.categoryName}</summary>
    <p>{p.tasks.join(' · ')}</p>
    <p>{p.modality} · {p.coverage.city} · {p.availability}</p>
    <p>Experiencia: {p.experience}</p>
    {p.hourlyRate !== null && <p>Tarifa por hora: $ {p.hourlyRate}</p>}
    {p.indicativePrice !== null && <p>Precio orientativo: $ {p.indicativePrice}</p>}
    {p.declaredCredential && <p>Matrícula declarada: {p.declaredCredential}</p>}
    <form onSubmit={event => { event.preventDefault(); decision.mutate() }}>
      <label>Decisión<select value={outcome} onChange={event => setOutcome(event.target.value as Outcome)}>
        <option value="APPROVED">Aprobar</option><option value="CHANGES_REQUIRED">Pedir correcciones</option><option value="REJECTED">Rechazar</option>
      </select></label>
      <label>Motivo {outcome === 'APPROVED' ? '(opcional)' : '(obligatorio)'}<textarea maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} /></label>
      {decision.isError && <p role="alert">No se pudo confirmar. Actualizá la lista y revisá la presentación.</p>}
      <button type="submit" disabled={decision.isPending || decision.isSuccess || (outcome !== 'APPROVED' && !reason.trim())}>Confirmar decisión</button>
    </form>
  </details>
}

export function ProviderReviews({ token, adminId }: { token: string; adminId: string }) {
  const queue = useQuery({ queryKey: ['provider-reviews', adminId], gcTime: 0, queryFn: () =>
    apiRequest<{ providers: Pending[] }>('/admin/provider-reviews', { headers: { Authorization: `Bearer ${token}` } }) })
  return <section className="modules-section" id="provider-reviews">
    <div className="section-title"><h2>Proveedores en revisión</h2><button onClick={() => void queue.refetch()}>Actualizar</button></div>
    {queue.isPending && <p>Cargando presentaciones…</p>}
    {queue.isError && <p role="alert">No pudimos cargar las presentaciones.</p>}
    {queue.data?.providers?.length === 0 && <p>No hay presentaciones pendientes.</p>}
    {queue.data?.providers?.map(item => <Review key={item.id + ':' + item.presentations[0]?.version} item={item} token={token} refresh={() => void queue.refetch()} />)}
  </section>
}
