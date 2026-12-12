/** Label + input/select/textarea + error message, so forms stay short. */
export default function Field({ label, error, as = 'input', children, ...props }) {
  const Tag = as;
  return (
    <label className="field">
      <span>{label}</span>
      {as === 'select' ? <select {...props}>{children}</select> : <Tag {...props} />}
      {error && <small className="error">{error}</small>}
    </label>
  );
}
