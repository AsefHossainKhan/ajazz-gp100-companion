import { useState } from "react";
import type { Profile } from "../profiles";
import { pages, type PageId } from "../pages/registry";
import { PageView } from "../pages/PageView";
import { ErrorBoundary } from "./ErrorBoundary";

interface Props {
  profile: Profile;
  onChangeController: () => void;
}

export function Shell({ profile, onChangeController }: Props) {
  const [pageId, setPageId] = useState<PageId>("tester");
  const page = pages.find((p) => p.id === pageId) ?? pages[0];

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <nav className="sidebar" aria-label="Sections">
        <div className="sidebar-head">
          <div className="brand">GP100 Companion</div>
          <div className="muted small">{profile.model.name}</div>
        </div>
        <ul className="nav-list">
          {pages.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="nav-item"
                aria-current={p.id === pageId ? "page" : undefined}
                onClick={() => {
                  setPageId(p.id);
                  document.getElementById("main")?.focus({ preventScroll: true });
                }}
              >
                {p.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <button type="button" className="btn btn-ghost" onClick={onChangeController}>
            Change controller
          </button>
        </div>
      </nav>
      <main className="content" id="main" tabIndex={-1} key={page.id}>
        <ErrorBoundary where={page.label} onReset={() => setPageId("tester")}>
          <PageView page={page} profile={profile} onChangeController={onChangeController} />
        </ErrorBoundary>
      </main>
    </div>
  );
}
