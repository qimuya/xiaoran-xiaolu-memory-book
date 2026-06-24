interface ToastProps {
  message: string;
  tone?: "pink" | "blue" | "mint";
}

export function Toast({ message, tone = "pink" }: ToastProps) {
  if (!message) {
    return null;
  }

  return (
    <div className={`toast toast-${tone}`} role="status" aria-live="polite">
      <span>♡</span>
      {message}
    </div>
  );
}
