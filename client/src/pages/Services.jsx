import { useState } from 'react';
import { getErrorMessage, servicesApi } from '../api/client';
import { useServices } from '../hooks';
import Badge from '../components/Badge';
import Field from '../components/Field';
import { compact, timeAgo } from '../utils';

const empty = { name: '', team: '', description: '', repoUrl: '' };

function ServiceForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(initial ? { ...empty, ...initial } : empty);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    else if (!/^[a-zA-Z0-9-_]+$/.test(form.name)) errs.name = 'Use letters, numbers, - or _ only';
    if (form.repoUrl && !/^https?:\/\/\S+\.\S+/.test(form.repoUrl)) errs.repoUrl = 'Enter a valid URL';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      const body = compact({ name: form.name, team: form.team, description: form.description, repoUrl: form.repoUrl });
      if (initial) await servicesApi.update(initial._id, body);
      else await servicesApi.create(body);
      onSaved();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h3>{initial ? `Edit ${initial.name}` : 'Add service'}</h3>
      {serverError && <p className="alert">{serverError}</p>}
      <div className="grid">
        <Field label="Name *" name="name" value={form.name} onChange={change} error={errors.name} placeholder="payments-api" />
        <Field label="Team" name="team" value={form.team} onChange={change} placeholder="Payments" />
        <Field label="Repository URL" name="repoUrl" value={form.repoUrl} onChange={change} error={errors.repoUrl} placeholder="https://github.com/…" />
      </div>
      <Field label="Description" as="textarea" rows="2" name="description" value={form.description} onChange={change} maxLength={300} />
      <div className="actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn">Save</button>
      </div>
    </form>
  );
}

export default function Services() {
  const { data: services, error, loading, reload } = useServices();
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(null); // service waiting for "delete everything" confirmation

  const remove = async (s, force = false) => {
    setMessage('');
    try {
      await servicesApi.remove(s._id, force);
      setConfirm(null);
      reload();
    } catch (err) {
      if (err.response?.status === 409) setConfirm({ service: s, text: getErrorMessage(err) });
      else setMessage(getErrorMessage(err));
    }
  };

  return (
    <main className="container">
      <div className="toolbar">
        <h2>Services</h2>
        <button className="btn" onClick={() => setEditing({})}>+ Add service</button>
      </div>
      {editing && <ServiceForm key={editing._id || 'new'} initial={editing._id ? editing : null} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {(error || message) && <p className="alert">{error || message}</p>}
      {confirm && (
        <div className="card confirm">
          <p>{confirm.text.replace(' Delete with ?force=true to remove them too.', '')}</p>
          <p>Delete <strong>{confirm.service.name}</strong> and all its history?</p>
          <div className="actions">
            <button className="btn btn-light" onClick={() => setConfirm(null)}>Keep it</button>
            <button className="btn btn-danger-solid" onClick={() => remove(confirm.service, true)}>Delete everything</button>
          </div>
        </div>
      )}
      {loading && !services ? <p className="center muted">Loading…</p> : services?.length === 0 ? (
        <p className="card center muted">No services yet. Add the apps you deploy, e.g. <em>web-frontend</em> or <em>payments-api</em>.</p>
      ) : (
        <div className="cards">
          {services?.map((s) => (
            <article key={s._id} className={`card service health-${s.health}`}>
              <div className="row-between">
                <h3>{s.name}</h3>
                <Badge value={s.health} />
              </div>
              <p className="muted small">{s.team || 'No team'}{s.repoUrl && <> · <a href={s.repoUrl} target="_blank" rel="noreferrer">repo ↗</a></>}</p>
              {s.description && <p className="small">{s.description}</p>}
              <p className="small">
                Prod: {s.lastProductionDeploy ? <><strong>{s.lastProductionDeploy.version}</strong> <Badge value={s.lastProductionDeploy.status} /> {timeAgo(s.lastProductionDeploy.startedAt)}</> : <span className="muted">no deploys yet</span>}
              </p>
              <p className="small">Open incidents: <strong>{s.openIncidents}</strong></p>
              <div className="row">
                <button className="btn btn-light btn-sm" onClick={() => setEditing(s)}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(s)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
