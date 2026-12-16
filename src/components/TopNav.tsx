import type { User } from "@supabase/supabase-js";
import { AccountMenu } from "./AccountMenu";

const navItems = [
  { href: "#home", label: "回忆首页" },
  { href: "#anniversaries", label: "纪念日" },
  { href: "#photos", label: "照片" },
  { href: "#diaries", label: "日记" },
  { href: "#wishlist", label: "心愿" },
  { href: "#wishlist", label: "美食" },
  { href: "#activities", label: "一起做过" },
  { href: "#period", label: "身体小日历" },
  { href: "#settings", label: "设置" },
];

interface TopNavProps {
  title: string;
  user: User;
  displayName?: string | null;
  onSignOut: () => void;
  onReplayOpening?: () => void;
}

export function TopNav({
  title,
  user,
  displayName,
  onSignOut,
  onReplayOpening,
}: TopNavProps) {
  const navTitle = title.replace(/\s*&\s*/g, " ♥ ");

  return (
    <nav className="top-nav" aria-label="页面导航">
      <a
        className="nav-brand"
        href="#home"
        onClick={(event) => {
          if (onReplayOpening) {
            event.preventDefault();
            onReplayOpening();
          }
        }}
        title={onReplayOpening ? "重看开场动画" : undefined}
      >
        <span>♡</span>
        {navTitle}
      </a>
      <div className="nav-links">
        {navItems.map((item) => (
          <a href={item.href} key={`${item.href}-${item.label}`}>
            {item.label}
          </a>
        ))}
      </div>
      <AccountMenu
        user={user}
        displayName={displayName}
        onSignOut={onSignOut}
      />
    </nav>
  );
}
