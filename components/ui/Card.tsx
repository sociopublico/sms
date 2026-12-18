export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`sms-card ${className}`.trim()}>{children}</div>;
}
