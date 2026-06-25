import { useState } from "react";
import type { User } from "@supabase/supabase-js";

interface AccountMenuProps {
  user: User;
  displayName?: string | null;
  onSignOut: () => void;
}

export function AccountMenu({ user, displayName, onSignOut }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const label = displayName ? `${displayName} ${user.email || ""}` : user.email || "当前账号";

  return (
    <div className="account-menu">
      <button
        type="button"
        className="account-trigger"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        <span>♡</span>
        <strong>{label}</strong>
      </button>
      {isOpen ? (
        <div className="account-popover" role="menu">
          <p>当前账号</p>
          <strong>{label}</strong>
          <button
            type="button"
            className="text-button danger-text"
            onClick={() => {
              setIsOpen(false);
              onSignOut();
            }}
          >
            退出登录
          </button>
        </div>
      ) : null}
    </div>
  );
}
