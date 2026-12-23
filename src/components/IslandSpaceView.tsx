import { useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import type { IslandConfig } from "../data/islands";
import { AccountMenu } from "./AccountMenu";

interface IslandSpaceViewProps {
  island: IslandConfig;
  isNight: boolean;
  onToggleAtmosphere: () => void;
  onBackToHub: () => void;
  user?: User | null;
  displayName?: string | null;
  onSignOut?: () => void;
  /** 当进入「光影与故事」岛时，可顶部优雅切换「光影相册」与「日常日记」 */
  tabs?: Array<{ id: string; label: string; content: ReactNode }>;
  children?: ReactNode;
}

/**
 * 第三幕：独立子空间外壳（彻底告别旧版一滑到底长单页）
 * 左上角常驻「← 返回云端群岛」，当前先无损承接对应模块的完整业务功能，后续可逐个岛深度重做。
 */
export function IslandSpaceView({
  island,
  isNight,
  onToggleAtmosphere,
  onBackToHub,
  user,
  displayName,
  onSignOut,
  tabs,
  children,
}: IslandSpaceViewProps) {
  const [activeTabId, setActiveTabId] = useState(tabs?.[0]?.id ?? "");

  const currentTabContent = tabs
    ? tabs.find((t) => t.id === activeTabId)?.content ?? tabs[0]?.content
    : children;

  return (
    <div
      className={`island-space-shell${island.id === "cake" ? " food-space" : ""}${isNight ? " is-night-accent" : ""}`}
      style={{ ["--space-accent" as string]: island.accentColor }}
    >
      <header className="island-space-topbar">
        <button
          type="button"
          className="island-back-btn"
          onClick={onBackToHub}
        >
          ← 返回云端群岛
        </button>

        <div className="island-space-heading">
          <small>{island.englishTag}</small>
          <strong>{island.name}</strong>
        </div>

        <div className="island-space-tools">
          <button
            type="button"
            className="island-theme-toggle"
            onClick={onToggleAtmosphere}
            title={isNight ? "切换晴空晚霞" : "切换璀璨星夜"}
          >
            {isNight ? "☀️" : "🌙"}
          </button>
          {user && onSignOut ? (
            <AccountMenu
              user={user}
              displayName={displayName}
              onSignOut={onSignOut}
            />
          ) : null}
        </div>
      </header>

      {tabs && tabs.length > 1 ? (
        <div className="island-space-tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === activeTabId}
              className={`island-space-tab${
                tab.id === activeTabId ? " is-active" : ""
              }`}
              onClick={() => setActiveTabId(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <main className="island-space-content">{currentTabContent}</main>
    </div>
  );
}
