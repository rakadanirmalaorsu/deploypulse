import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DEPLOY_STATUSES, ENVIRONMENTS, deploymentsApi, getErrorMessage } from '../api/client';
import { useLoad, useServices } from '../hooks';
import Badge from '../components/Badge';
import Field from '../components/Field';
import Pager from '../components/Pager';
import { compact, fmtDateTime, label, toLocalInput } from '../utils';

function DeploymentForm({ services, onSaved, onCancel }) {
  const [form, setForm] = useState({
    service: services[0]?._id || '', version: '', environment: 'production', status: 'in_progress',
    commitSha: '', deployedBy: '', notes: '', startedAt: toLocalInput(new Date()),
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.service) errs.service = 'Pick a service';
    if (!form.version.trim()) errs.version = 'Version is required';
    if (form.commitSha && !/^[0-9a-fA-F]{7,40}$/.test(form.commitSha)) errs.commitSha = '7–40 hex characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      await deploymentsApi.create(compact({ ...form, startedAt: form.startedAt ? new Date(form.startedAt).toISOString() : '' }));
      onSaved();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h3>Log a deployment</h3>
      {serverError && <p className="alert">{serverError}</p>}
      <div className="grid">
        <Field label="Service *" as="select" name="service" value={form.service} onChange={change} error={errors.service}>
          {services.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </Field>
        <Field label="Version *" name="version" value={form.version} onChange={change} error={errors.version} placeholder="v1.4.0" />
        <Field label="Environment" as="select" name="environment" value={form.environment} onChange={change}>
          {ENVIRONMENTS.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </Field>
        <Field label="Status" as="select" name="status" value={form.status} onChange={change}>
          {DEPLOY_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </Field>
        <Field label="Commit SHA" name="commitSha" value={form.commitSha} onChange={change} error={errors.commitSha} placeholder="a1b2c3d" />
        <Field label="Deployed by" name="deployedBy" value={form.deployedBy} onChange={change} placeholder="Your name or CI" />
        <Field label="Started at" type="datetime-local" name="startedAt" value={form.startedAt} onChange={change} />
      </div>
      <Field label="Notes" as="textarea" rows="2" name="notes" value={form.notes} onChange={change} maxLength={500} placeholder="What changed?" />
      <div className="actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn">Save</button>
      </div>
    </form>
  );
}

export default function Deployments() {
  const { data: services } = useServices();
  const [filters, setFilters] = useState({ service: '', environment: '', status: '', page: 1 });
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');
  const { data, error, loading, reload } = useLoad(
    async () => (await deploymentsApi.list(compact(filters))).data,
    [filters]
  );

  const setFilter = (e) => setFilters({ ...filters, [e.target.name]: e.target.value, page: 1 });

  const setStatus = async (d, status) => {
    try { await deploymentsApi.update(d._id, { status }); reload(); } catch (err) { setMessage(getErrorMessage(err)); }
  };
  const remove = async (d) => {
    try { await deploymentsApi.remove(d._id); reload(); } catch (err) { setMessage(getErrorMessage(err)); }
  };

  return (
    <main className="container">
      <div className="toolbar">
        <h2>Deployments</h2>
        <button className="btn" disabled={!services?.length} onClick={() => setAdding(true)}>+ Log deployment</button>
      </div>
      {services?.length === 0 && <p className="card muted">Add a <Link to="/services">service</Link> first.</p>}
      {adding && services?.length > 0 && <DeploymentForm services={services} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}

      <div className="filters">
        <select name="service" value={filters.service} onChange={setFilter} aria-label="Filter by service">
          <option value="">All services</option>
          {services?.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select name="environment" value={filters.environment} onChange={setFilter} aria-label="Filter by environment">
          <option value="">All environments</option>
          {ENVIRONMENTS.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </select>
        <select name="status" value={filters.status} onChange={setFilter} aria-label="Filter by status">
          <option value="">All statuses</option>
          {DEPLOY_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
        </select>
      </div>

      {(error || message) && <p className="alert">{error || message}</p>}
      {loading && !data ? <p className="center muted">Loading…</p> : data?.data.length === 0 ? (
        <p className="card center muted">No deployments match these filters.</p>
      ) : (
        <div className="card scroll">
          <table>
            <thead><tr><th>Service</th><th>Version</th><th>Env</th><th>Status</th><th>Started</th><th>Duration</th><th>By</th><th /></tr></thead>
            <tbody>
              {data?.data.map((d) => (
                <tr key={d._id}>
                  <td><strong>{d.service?.name}</strong></td>
                  <td><code>{d.version}</code>{d.commitSha && <div className="muted small"><code>{d.commitSha.slice(0, 7)}</code></div>}</td>
                  <td><Badge value={d.environment} /></td>
                  <td>
                    <select className={`badge badge-${d.status}`} value={d.status} onChange={(e) => setStatus(d, e.target.value)} aria-label="Change status">
                      {DEPLOY_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                    </select>
                  </td>
                  <td className="small">{fmtDateTime(d.startedAt)}</td>
                  <td className="small">{d.durationMinutes === null ? '—' : `${d.durationMinutes} min`}</td>
                  <td className="small">{d.deployedBy || '—'}</td>
                  <td><button className="btn btn-danger btn-sm" onClick={() => remove(d)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager pagination={data?.pagination} onPage={(page) => setFilters({ ...filters, page })} />
    </main>
  );
}
