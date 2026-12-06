import { useCallback, useEffect, useRef, useState } from 'react';
import { call, isDemo, OPS_URL, type AuditRow, type Machine, type Metrics, type Notification, type Reassignment, type Signup, type Ticket, type Worker, type HrRequest, type Complaint } from './api';

export type PortalData = {
  tickets: Ticket[]; audit: AuditRow[]; metrics: Metrics | null; reassign: Reassignment[];
  machines: Machine[]; notes: Notification[]; signups: Signup[]; workers: Worker[]; hr: HrRequest[]; complaints: Complaint[];
};
export type PortalState = PortalData & { live: boolean; flash: string | null; reload: () => Promise<void> };
const EMPTY: PortalData = { tickets: [], audit: [], metrics: null, reassign: [], machines: [], notes: [], signups: [], workers: [], hr: [], complaints: [] };

/** Everything the portal shows, kept fresh by server-sent events with a slow poll as a fallback. */
export function usePortalData(token: string, onUnauthorized: () => void) {
  const [data, setData] = useState<PortalData>(EMPTY);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [tickets, audit, metrics, reassign, machines, notes, signups, workers, hr, complaints] = await Promise.all([
        call<Ticket[]>(token, '/v1/tickets'),
        call<AuditRow[]>(token, '/v1/audit?limit=150'),
        call<Metrics>(token, '/v1/metrics'),
        call<Reassignment[]>(token, '/v1/reassignments'),
        call<Machine[]>(token, '/v1/machines'),
        call<Notification[]>(token, '/v1/notifications'),
        call<Signup[]>(token, '/v1/signups').catch(() => [] as Signup[]),
        call<Worker[]>(token, '/v1/workers').catch(() => [] as Worker[]),
        call<HrRequest[]>(token, '/v1/hr/requests').catch(() => [] as HrRequest[]),
        call<Complaint[]>(token, '/v1/complaints').catch(() => [] as Complaint[]),
      ]);
      setData({ tickets, audit, metrics, reassign, machines, notes, signups, workers, hr, complaints });
    } catch (e) {
      if ((e as { status?: number }).status === 401) onUnauthorized();
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    load();
    if (isDemo()) return; // sample data: no live stream
    const es = new EventSource(`${OPS_URL}/v1/events?token=${encodeURIComponent(token)}`);
    const schedule = () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(load, 250);
    };
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('ticket', (e) => {
      const t = JSON.parse((e as MessageEvent).data) as Ticket;
      setFlash(t.id);
      window.setTimeout(() => setFlash(null), 4000);
      schedule();
    });
    for (const k of ['audit', 'reassignment', 'notification', 'hr', 'complaint']) es.addEventListener(k, schedule);
    const poll = window.setInterval(load, 15000);
    return () => { es.close(); window.clearInterval(poll); };
  }, [token, load]);

  return { ...data, live, flash, reload: load };
}
