import { backend, fail } from './client'
import type { AppData } from '../domain/data'

export interface PartnerConnection {
  id: string
  status: 'pending' | 'accepted'
  is_sender: boolean
  partner_id: string
  partner_name: string
  partner_email: string
  partner_enabled: boolean
}

export const partnerApi = {
  connection: async (): Promise<PartnerConnection | null> => {
    const { data, error } = await backend.rpc('get_partner_connection')
    fail(error)
    const rows = data as PartnerConnection[] | null
    if (rows && rows.length > 1) throw new Error('Multiple partner connections were returned.')
    return rows?.[0] ?? null
  },
  invite: async (email: string) => {
    const { error } = await backend.rpc('partner_invite', { partner_email: email.trim() })
    fail(error)
  },
  accept: async (id: string) => {
    const { error } = await backend.rpc('partner_accept', { connection_id: id })
    fail(error)
  },
  unlink: async (id: string) => {
    const { error } = await backend.rpc('partner_unlink', { connection_id: id })
    fail(error)
  },
  getData: async (owner: string): Promise<AppData | null> => {
    const { data, error } = await backend.from('docs').select('body').eq('owner_id', owner).eq('key', 'data-main').maybeSingle()
    fail(error)
    const body = (data as { body: string } | null)?.body
    return body ? JSON.parse(body) as AppData : null
  },
  getFile: async (owner: string, id: string): Promise<Blob> => {
    const { data, error } = await backend.from('files').select('data').eq('owner_id', owner).eq('id', id).maybeSingle()
    fail(error)
    const url = (data as { data: string } | null)?.data
    if (!url) throw new Error('This file is unavailable or sharing has ended.')
    return (await fetch(url)).blob()
  },
}
