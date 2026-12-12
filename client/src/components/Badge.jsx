import { label } from '../utils';

/** Coloured pill. `value` decides the colour via CSS class (e.g. badge-success, badge-sev1). */
export default function Badge({ value }) {
  return <span className={`badge badge-${String(value).toLowerCase()}`}>{label(value)}</span>;
}
