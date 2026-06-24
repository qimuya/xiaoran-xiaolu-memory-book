const navItems = [
  { href: "#home", label: "回忆首页" },
  { href: "#anniversaries", label: "纪念日" },
  { href: "#photos", label: "照片" },
  { href: "#diaries", label: "日记" },
  { href: "#wishlist", label: "心愿" },
  { href: "#wishlist", label: "美食" },
  { href: "#settings", label: "设置" },
];

interface TopNavProps {
  title: string;
}

export function TopNav({ title }: TopNavProps) {
  const navTitle = title.replace(/\s*&\s*/g, " ♥ ");

  return (
    <nav className="top-nav" aria-label="页面导航">
      <a className="nav-brand" href="#home">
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
    </nav>
  );
}
