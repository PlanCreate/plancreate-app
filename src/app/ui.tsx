// Shared bits of the interface.
export function Logo({ size = 28, light = false }: { size?: number; light?: boolean }) {
  const ink = light ? "#ffffff" : "#1f1f1f";
  return (
    <span className="logo" style={{ color: ink }}>
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <path d="M28 90V16H50A22 22 0 0 1 59.64 57.77" fill="none" stroke={ink} strokeWidth="18" />
        <path d="M57.52 58.67A22 22 0 0 1 50 60H37" fill="none" stroke="#f3c431" strokeWidth="18" />
      </svg>
      <span style={{ fontSize: size * 0.8 }}>
        <span style={{ fontWeight: 300 }}>Plan</span>
        <b>Create</b>
      </span>
    </span>
  );
}
