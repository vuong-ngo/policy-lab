import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppShell({
  navGroups,
  activeTab,
  onSelectTab,
  currentTitle,
  currentSubtitle,
  labMode,
  moodleUrl,
  engine,
  canSwitchEngine,
  switchingEngine,
  onChangeEngine,
  profile,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        navGroups={navGroups}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        labMode={labMode}
        moodleUrl={moodleUrl}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="main-area">
        <Topbar
          title={currentTitle}
          subtitle={currentSubtitle}
          labMode={labMode}
          engine={engine}
          canSwitchEngine={canSwitchEngine}
          switchingEngine={switchingEngine}
          onChangeEngine={onChangeEngine}
          profile={profile}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="content animate-in">{children}</main>
      </div>
    </div>
  );
}
