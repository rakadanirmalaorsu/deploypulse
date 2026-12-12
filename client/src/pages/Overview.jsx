import { Link } from 'react-router-dom';
import { incidentsApi, metricsApi, servicesApi } from '../api/client';
import { useLoad } from '../hooks';
import Badge from '../components/Badge';
import { fmtMinutes, timeAgo } from '../utils';

function Stat({ title, value, hint, tone }) {
  return (
    <div className={`card stat ${tone || ''}`}>
      <span className="muted small">{title}</span>
      <strong>{value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}

/** 14-day bar chart drawn with plain HTML/CSS (no chart library needed). */
function DeployChart({ series }) {
  const max = Math.max(1, ...series.map((d) => d.total));
  return (
    <div className="chart" role="img" aria-label="Deployments per day for the last 14 days">
      {series.map((d) => (
        <div key={d.day} className="bar-col" title={`${d.day}: ${d.success} successful, ${d.other} other`}>
          <div className="bar">
            <div className="seg other" style={{ height: `${(d.other / max) * 100}%` }} />
            <div className="seg ok" style={{ height: `${(d.success / max) * 100}%` }} />
          </div>
          <span className="bar-label">{new Date(d.day).getDate()}</span>
        </div>
      ))}
    </div>
  );
}

export default function Overview() {
  const { data, error, loading } = useLoad(async () => {
    const [m, s, i] = await Promise.all([metricsApi.get(30), servicesApi.list(), incidentsApi.list({ active: 'true', limit: 5 })]);
    return { metrics: m.data.data, services: s.data.data, incidents: i.data.data };
  }, []);

  if (loading && !data) return <p className="center muted pad">Loading…</p>;
  if (error) return <main className="container"><p className="alert">{error}</p></main>;
  const { metrics: m, services, incidents } = data;
  const openTotal = Object.values(m.openIncidents).reduce((a, b) => a + b, 0);

  if (!services.length) {
    return (
      <main className="container">
        <div className="card empty">
          <h2>Welcome to DeployPulse</h2>
          <p className="muted">Start by adding a service, then log its deployments and incidents.</p>
          <Link className="btn" to="/services">+ Add your first service</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container">
      <div className="toolbar"><h2>Overview <span className="muted small">last {m.windowDays} days</span></h2></div>

      <section className="stats">
        <Stat title="Deployments" value={m.totalDeploys} hint={`${m.productionDeploys} to production`} />
        <Stat title="Success rate" value={m.deploySuccessRate === null ? '—' : `${m.deploySuccessRate}%`} tone={m.deploySuccessRate !== null && m.deploySuccessRate < 80 ? 'warn' : 'good'} />
        <Stat title="Change failure rate" value={m.changeFailureRate === null ? '—' : `${m.changeFailureRate}%`} hint="prod deploys that failed or caused an incident" tone={m.changeFailureRate > 15 ? 'warn' : ''} />
        <Stat title="MTTR" value={fmtMinutes(m.mttrMinutes)} hint={`mean time to resolve · ${m.resolvedIncidents} resolved`} />
        <Stat title="Open incidents" value={openTotal} hint={`${m.openIncidents.SEV1} SEV1 · ${m.openIncidents.SEV2} SEV2`} tone={m.openIncidents.SEV1 ? 'bad' : openTotal ? 'warn' : 'good'} />
      </section>

      <div className="two-col">
        <section className="card">
          <h3>Deployments per day</h3>
          <DeployChart series={m.deploysPerDay} />
          <p className="legend small muted"><i className="dot ok" /> Successful <i className="dot other" /> Failed / rolled back / running</p>
        </section>

        <section className="card">
          <div className="row-between"><h3>Active incidents</h3><Link to="/incidents" className="small">View all →</Link></div>
          {incidents.length === 0 ? <p className="muted">No active incidents 🎉</p> : (
            <ul className="plain">
              {incidents.map((i) => (
                <li key={i._id}>
                  <Badge value={i.severity} /> <Link to={`/incidents?open=${i._id}`}>{i.title}</Link>
                  <span className="muted small"> · {i.service?.name} · {timeAgo(i.detectedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Service health</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Service</th><th>Health</th><th>Last prod deploy</th><th>Open incidents</th></tr></thead>
            <tbody>
              {services.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong><div className="muted small">{s.team}</div></td>
                  <td><Badge value={s.health} /></td>
                  <td>{s.lastProductionDeploy ? <>{s.lastProductionDeploy.version} <Badge value={s.lastProductionDeploy.status} /> <span className="muted small">{timeAgo(s.lastProductionDeploy.startedAt)}</span></> : <span className="muted">never</span>}</td>
                  <td>{s.openIncidents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
