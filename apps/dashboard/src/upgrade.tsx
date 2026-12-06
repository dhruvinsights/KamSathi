import { useEffect, useState } from 'react';
import { addDoc, collection, getFirestore, serverTimestamp } from 'firebase/firestore';
import { firebaseApp } from './firebase';
import { LOCKED } from './api';

/** Plans for Indian plants, from a single small factory to multi-plant enterprises. Prices exclude GST. */
export const PLANS: { name: string; price: string; unit: string; who: string; points: string[]; best?: boolean }[] = [
  { name: 'Pilot', price: 'Free', unit: '30 days', who: 'Try it on one line', points: ['1 plant, up to 25 workers', 'All voice features, 29 languages', 'Supervisor portal', 'Email support'] },
  { name: 'Factory', price: '₹299', unit: 'per worker / month', who: 'Small and mid-size plants', points: ['25 to 250 workers', 'Tickets, leave, salary, complaints, SOS', 'Your SOPs and documents', 'Google Workspace alerts and reports'], best: true },
  { name: 'Growth', price: '₹249', unit: 'per worker / month', who: '250+ workers, many shifts', points: ['Salesforce, ServiceNow, HRMS connectors', 'Single sign-on and roles', 'Usage analytics by line and language', 'Priority support'] },
  { name: 'Enterprise', price: 'Custom', unit: 'multi-plant', who: 'Groups and OEMs', points: ['Multiple plants and companies', 'Private cloud or region of choice', '99.9% uptime SLA', 'Dedicated success manager'] },
];

/** Plans and a contact form. Opens when a visitor in explore mode tries something that changes data. */
export function Upgrade({ email, open: forced, onClose }: { email?: string | null; open?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState('Factory');
  const [sent, setSent] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  useEffect(() => { const on = () => setOpen(true); addEventListener(LOCKED, on); return () => removeEventListener(LOCKED, on); }, []);
  const show = open || !!forced;
  if (!show) return null;
  const close = () => { setOpen(false); onClose?.(); };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim().slice(0, 500);
    setSent('busy');
    try {
      await addDoc(collection(getFirestore(firebaseApp), 'leads'), {
        name: v('name'), company: v('company'), email: v('email'), phone: v('phone'), workers: v('workers'), plan, message: v('message'),
        source: 'portal', created_at: serverTimestamp(),
      });
      setSent('done');
    } catch { setSent('error'); }
  };

  return (
    <div className="up-backdrop" role="dialog" aria-modal="true" aria-label="Plans and contact" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="up">
        <button type="button" className="up-x" onClick={close} aria-label="Close">×</button>
        <div className="up-head">
          <span className="up-tag">Explore mode</span>
          <h2>Go live in your plant</h2>
          <p className="muted">You are looking at a sample plant. Pick a plan and our team will set up your company workspace, connect your systems and train your supervisors, usually within a week.</p>
        </div>
        <div className="up-plans">
          {PLANS.map((p) => (
            <button type="button" key={p.name} className={`up-plan ${plan === p.name ? 'on' : ''} ${p.best ? 'best' : ''}`} onClick={() => setPlan(p.name)}>
              {p.best && <span className="up-best">Most chosen</span>}
              <b>{p.name}</b><span className="up-who">{p.who}</span>
              <span className="up-price">{p.price}<small> {p.unit}</small></span>
              <ul>{p.points.map((x) => <li key={x}>{x}</li>)}</ul>
            </button>
          ))}
        </div>
        <p className="muted small">Prices exclude GST. Billed yearly; monthly billing available. No payment now: our team contacts you first.</p>
        {sent === 'done' ? (
          <div className="up-done"><b>Thank you!</b> We will contact you within one working day about the {plan} plan.</div>
        ) : (
          <form className="up-form" onSubmit={submit}>
            <input className="input" name="name" placeholder="Your name" required />
            <input className="input" name="company" placeholder="Company and plant" required />
            <input className="input" name="email" type="email" placeholder="Work email" defaultValue={email ?? ''} required />
            <input className="input" name="phone" placeholder="Phone (optional)" />
            <select className="input" name="workers" defaultValue="25-100"><option>Under 25</option><option>25-100</option><option>100-250</option><option>250-1000</option><option>1000+</option></select>
            <textarea className="input" name="message" rows={2} placeholder="What would you like KamSathi to handle first?" />
            <button className="btn wide" disabled={sent === 'busy'}>{sent === 'busy' ? 'Sending…' : `Contact me about ${plan}`}</button>
            {sent === 'error' && <p className="error">Could not send. Please write to dhruvchaturvedi999@gmail.com.</p>}
          </form>
        )}
      </div>
    </div>
  );
}
