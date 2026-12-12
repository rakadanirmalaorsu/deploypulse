import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { INCIDENT_STATUSES, SEVERITIES, deploymentsApi, getErrorMessage, incidentsApi } from '../api/client';
import { useLoad, useServices } from '../hooks';
import Badge from '../components/Badge';
import Field from '../components/Field';
import Pager from '../components/Pager';
import { compact, fmtDateTime, fmtMinutes, label, timeAgo } from '../utils';

function IncidentForm({ services, onSaved, onCancel }) {
  const [form, setForm] = useState({ service: services[0]?._id || '', title: '', severity: 'SEV3', description: '', deployment: '' });
  const [deploys, setDeploys] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value, ...(e.target.name === 'service' ? { deployment: '' } : {}) });

  // When the service changes, load its recent deployments so one can be linked as the suspected cause
  useEffect(() => {
    if (!form.service) return;
    deploymentsApi.list({ service: form.service, limit: 10 }).then((r) => setDeploys(r.data.data)).catch(() => setDeploys([]));
  }, [form.service]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.service) errs.service = 'Pick a service';
    if (!form.title.trim()) errs.title = 'Title is required';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      await incidentsApi.create(compact(form));
      onSaved();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h3>Report an incident</h3>
      {serverError && <p className="alert">{serverError}</p>}
      <div className="grid">
        <Field label="Service *" as="select" name="service" value={form.service} onChange={change} error={errors.service}>
          {services.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </Field>
        <Field label="Severity" as="select" name="severity" value={form.severity} onChange={change}>
          {SEVERITIES.map((x) => <option key={x}>{x}</option>)}
        </Field>
        <Field label="Caused by deployment (optional)" as="select" name="deployment" value={form.deployment} onChange={change}>
          <option value="">Unknown / not deploy-related</option>
          {deploys.map((d) => <option key={d._id} value={d._id}>{d.version} · {d.environment} · {timeAgo(d.startedAt)}</option>)}
        </Field>
      </div>
      <Field label="Title *" name="title" value={form.title} onChange={change} error={errors.title} placeholder="Checkout returning 500 errors" />
      <Field label="Description" as="textarea" rows="3" name="description" value={form.description} onChange={change} maxLength={1000} placeholder="Impact, symptoms, first alert…" />
      <div className="actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn">Report</button>
      </div>
    </form>
  );
}

/** Side panel with the incident timeline, status controls and a box to post updates. */
function IncidentDetail({ id, onClose, onChanged }) {
  const { data: inc, error, reload } = useLoad(async () => (await incidentsApi.get(id)).data.data, [id]);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');

  const post = async (e) => {
    e.preventDefault();
    if (!note.trim()) return setMessage('Write an update first');
    try {
      await incidentsApi.addUpdate(id, compact({ message: note, status }));
      setNote(''); setStatus(''); setMessage('');
      reload(); onChanged();
    } catch (err) { setMessage(getErrorMessage(err)); }
  };
  const resolve = async () => {
    try { await incidentsApi.update(id, { status: 'resolved' }); reload(); onChanged(); } catch (err) { setMessage(getErrorMessage(err)); }
  };
  const remove = async () => {
    try { await incidentsApi.remove(id); onClose(); onChanged(); } catch (err) { setMessage(getErrorMessage(err)); }
  };

  return (
    <aside className="panel" aria-label="Incident details">
      <div className="row-between"><span className="muted small">Incident</span><button className="btn btn-light btn-sm" onClick={onClose}>✕ Close</button></div>
      {error && <p className="alert">{error}</p>}
      {inc && (
        <>
          <h3>{inc.title}</h3>
          <p><Badge value={inc.severity} /> <Badge value={inc.status} /> <span className="muted small">{inc.service?.name}</span></p>
          {inc.description && <p className="small">{inc.description}</p>}
          <dl className="meta small">
            <dt>Detected</dt><dd>{fmtDateTime(inc.detectedAt)}</dd>
            <dt>Resolved</dt><dd>{inc.resolvedAt ? `${fmtDateTime(inc.resolvedAt)} (${fmtMinutes(inc.minutesToResolve)})` : '—'}</dd>
            <dt>Linked deploy</dt><dd>{inc.deployment ? `${inc.deployment.version} (${inc.deployment.environment})` : '—'}</dd>
          </dl>
          {message && <p className="alert">{message}</p>}
          {inc.status !== 'resolved' && <button className="btn btn-good btn-block" onClick={resolve}>✓ Mark resolved</button>}

          <h4>Timeline</h4>
          <ol className="timeline">
            {[...inc.updates].reverse().map((u) => (
              <li key={u._id}>
                <span className="muted small">{fmtDateTime(u.createdAt)} {u.status && <Badge value={u.status} />}</span>
                <p>{u.message}</p>
              </li>
            ))}
          </ol>

          <form className="form" onSubmit={post}>
            <Field label="Post an update" as="textarea" rows="2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Rolled back to v1.9.3, error rate dropping" />
            <div className="row">
              <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="New status">
                <option value="">Keep status</option>
                {INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
              <button className="btn">Post</button>
            </div>
          </form>
          <button className="btn btn-danger btn-sm del" onClick={remove}>Delete incident</button>
        </>
      )}
    </aside>
  );
}

export default function Incidents() {
  const { data: services } = useServices();
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const [filters, setFilters] = useState({ service: '', severity: '', status: '', active: 'true', page: 1 });
  const [adding, setAdding] = useState(false);
  const { data, error, loading, reload } = useLoad(async () => (await incidentsApi.list(compact(filters))).data, [filters]);

  const setFilter = (e) => {
    const { name, value } = e.target;
    // "status" and "active only" can't both apply
    setFilters({ ...filters, [name]: value, ...(name === 'status' && value ? { active: '' } : {}), page: 1 });
  };

  return (
    <main className={`container ${openId ? 'with-panel' : ''}`}>
      <div className="toolbar">
        <h2>Incidents</h2>
        <button className="btn btn-bad" disabled={!services?.length} onClick={() => setAdding(true)}>+ Report incident</button>
      </div>
      {services?.length === 0 && <p className="card muted">Add a <Link to="/services">service</Link> first.</p>}
      {adding && services?.length > 0 && <IncidentForm services={services} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}

      <div className="filters">
        <select name="service" value={filters.service} onChange={setFilter} aria-label="Filter by service">
          <option value="">All services</option>
          {services?.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select name="severity" value={filters.severity} onChange={setFilter} aria-label="Filter by severity">
          <option value="">All severities</option>
          {SEVERITIES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select name="status" value={filters.status} onChange={setFilter} aria-label="Filter by status">
          <option value="">Any status</option>
          {INCIDENT_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={filters.active === 'true'} onChange={(e) => setFilters({ ...filters, active: e.target.checked ? 'true' : '', status: '', page: 1 })} />
          Active only
        </label>
      </div>

      {error && <p className="alert">{error}</p>}
      {loading && !data ? <p className="center muted">Loading…</p> : data?.data.length === 0 ? (
        <p className="card center muted">No incidents here. 🎉</p>
      ) : (
        <div className="list">
          {data?.data.map((i) => (
            <button key={i._id} className={`card incident sev-${i.severity.toLowerCase()} ${openId === i._id ? 'selected' : ''}`} onClick={() => setParams({ open: i._id })}>
              <div className="row-between">
                <strong>{i.title}</strong>
                <span><Badge value={i.severity} /> <Badge value={i.status} /></span>
              </div>
              <span className="muted small">
                {i.service?.name} · detected {timeAgo(i.detectedAt)}
                {i.deployment && <> · after deploy <code>{i.deployment.version}</code></>}
                {i.resolvedAt && <> · resolved in {fmtMinutes(i.minutesToResolve)}</>}
              </span>
            </button>
          ))}
        </div>
      )}
      <Pager pagination={data?.pagination} onPage={(page) => setFilters({ ...filters, page })} />

      {openId && <IncidentDetail key={openId} id={openId} onClose={() => setParams({})} onChanged={reload} />}
    </main>
  );
}
