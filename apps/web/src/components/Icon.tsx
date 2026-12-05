import { ICONS, type IconName } from '../icons';
import * as si from 'simple-icons';

export function Icon({ name, className = 'ic' }: { name: IconName; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}

/** Official brand marks from Simple Icons (CC0), drawn in each brand's own colour. */
export type BrandName = 'gemini' | 'google' | 'cloud' | 'firebase' | 'android' | 'apple' | 'chat' | 'calendar' | 'sheets' | 'gmail' | 'translate';
const BRANDS: Record<BrandName, { path: string; hex: string; title: string }> = {
  gemini: si.siGooglegemini, google: si.siGoogle, cloud: si.siGooglecloud, firebase: si.siFirebase, android: si.siAndroid,
  apple: si.siApple, chat: si.siGooglechat, calendar: si.siGooglecalendar, sheets: si.siGooglesheets, gmail: si.siGmail,
  translate: si.siGoogletranslate,
};

export function Brand({ name, size = 20, mono }: { name: BrandName; size?: number; mono?: string }) {
  const b = BRANDS[name];
  return (
    <svg className="brand-ic" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={b.title}>
      <path d={b.path} fill={mono ?? `#${b.hex}`} />
    </svg>
  );
}

/** Salesforce and ServiceNow are not in Simple Icons, so they are shown as wordmarks in their brand colours. */
export function Wordmark({ name }: { name: 'salesforce' | 'servicenow' }) {
  return name === 'salesforce'
    ? <span className="wordmark sf" aria-label="Salesforce">salesforce</span>
    : <span className="wordmark sn" aria-label="ServiceNow">servicen<span className="sn-o">o</span>w</span>;
}
