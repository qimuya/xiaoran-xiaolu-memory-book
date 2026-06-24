interface HeartBurstProps {
  trigger: number;
}

export function HeartBurst({ trigger }: HeartBurstProps) {
  if (trigger === 0) {
    return null;
  }

  return (
    <div className="heart-burst" aria-hidden="true" key={trigger}>
      <span>♡</span>
      <span>♥</span>
      <span>♡</span>
      <span>✦</span>
      <span>♡</span>
    </div>
  );
}
