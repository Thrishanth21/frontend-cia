import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from './api.js';

const GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const DEMO_ACCOUNTS = import.meta.env.DEV ? [
  { username: 'admin', password: 'admin123', label: 'Admin account', detail: 'Full inventory access', initial: 'A' },
  { username: 'user', password: 'user123', label: 'Member account', detail: 'Submit and track requests', initial: 'U' },
] : [];
const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'inventory', label: 'Blood inventory', icon: 'drop' },
  { id: 'requests', label: 'Requests', icon: 'clipboard' },
];

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    drop: <path d="M12 3.2S5.7 10.1 5.7 14.5a6.3 6.3 0 0 0 12.6 0C18.3 10.1 12 3.2 12 3.2Z" />,
    clipboard: <><rect x="5" y="5" width="14" height="16" rx="2" /><path d="M9 5V3h6v2M9 11h6M9 15h6" /></>,
    users: <><path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M20 20v-1.6a3.4 3.4 0 0 0-2.6-3.3M16 4.2a3.5 3.5 0 0 1 0 6.7" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    alert: <><path d="M10.3 3.8 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 3h.01" /></>,
    heart: <path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" />,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></>,
    trash: <><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  };
  return <svg {...common}>{paths[name] || null}</svg>;
}

function readSavedUser() {
  try {
    const saved = JSON.parse(localStorage.getItem('bloodline-user') || 'null');
    return saved && typeof saved.username === 'string' && typeof saved.token === 'string' && ['admin', 'user'].includes(saved.role) ? saved : null;
  } catch {
    return null;
  }
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase();
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function App() {
  const [user, setUser] = useState(readSavedUser);
  const [page, setPage] = useState('overview');
  const [inventory, setInventory] = useState([]);
  const [requests, setRequests] = useState([]);
  const [compatibility, setCompatibility] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [loginError, setLoginError] = useState('');
  const [modal, setModal] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All requests');
  const [loginForm, setLoginForm] = useState(DEMO_ACCOUNTS[0] ? { username: DEMO_ACCOUNTS[0].username, password: DEMO_ACCOUNTS[0].password } : { username: '', password: '' });

  const isAdmin = user?.role === 'admin';
  const hasUntrackedGroup = GROUPS.some(group => !inventory.some(item => item.group === group));
  const refresh = useCallback(async (currentUser = user) => {
    if (!currentUser) return;
    setLoading(true);
    setLoadError('');
    try {
      const [stock, requestList, groups] = await Promise.all([
        apiRequest('/api/inventory', { user: currentUser }),
        apiRequest('/api/requests', { user: currentUser }),
        currentUser.role === 'admin' ? apiRequest('/api/blood-groups', { user: currentUser }) : Promise.resolve([]),
      ]);
      setInventory(stock);
      setRequests(requestList);
      setCompatibility(groups);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) refresh(user);
  }, [user, refresh]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const totals = useMemo(() => {
    const units = inventory.reduce((sum, item) => sum + item.units, 0);
    const low = inventory.filter(item => item.units <= item.threshold).length;
    const pending = requests.filter(item => item.status === 'Pending').length;
    return { units, low, pending };
  }, [inventory, requests]);

  const visibleInventory = useMemo(() => inventory.filter(item =>
    item.group.toLowerCase().includes(query.trim().toLowerCase()),
  ), [inventory, query]);

  const visibleRequests = useMemo(() => requests.filter(item => {
    const matchesQuery = [item.patient, item.hospital, item.group, item.username]
      .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));
    return matchesQuery && (statusFilter === 'All requests' || item.status === statusFilter);
  }), [requests, query, statusFilter]);

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError('');
    try {
      const result = await apiRequest('/api/auth/login', { method: 'POST', body: loginForm });
      const signedInUser = { ...result.user, token: result.token };
      localStorage.setItem('bloodline-user', JSON.stringify(signedInUser));
      setUser(signedInUser);
      setPage('overview');
    } catch (error) {
      setLoginError(error.message);
    }
  }

  function signOut() {
    localStorage.removeItem('bloodline-user');
    setUser(null);
    setInventory([]);
    setRequests([]);
    setPage('overview');
    setLoginError('');
  }

  async function submitInventory(event) {
    event.preventDefault();
    const { item, group, units, threshold } = modal;
    try {
      await apiRequest(item ? `/api/inventory/${encodeURIComponent(item.id)}` : '/api/inventory', {
        user,
        method: item ? 'PUT' : 'POST',
        body: { group, units: Number(units), threshold: Number(threshold) },
      });
      setModal(null);
      setNotice(item ? 'Inventory updated.' : 'Blood group added to inventory.');
      await refresh();
    } catch (error) {
      setModal(current => ({ ...current, error: error.message }));
    }
  }

  async function deleteInventory(item) {
    if (!window.confirm(`Remove ${item.group} from the blood inventory?`)) return;
    try {
      await apiRequest(`/api/inventory/${encodeURIComponent(item.id)}`, { user, method: 'DELETE' });
      setNotice(`${item.group} removed from inventory.`);
      await refresh();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function submitRequest(event) {
    event.preventDefault();
    const { patient, hospital, group, units } = modal;
    try {
      await apiRequest('/api/requests', {
        user,
        method: 'POST',
        body: { patient: patient.trim(), hospital: hospital.trim(), group, units: Number(units) },
      });
      setModal(null);
      setNotice('Your blood request has been submitted.');
      await refresh();
    } catch (error) {
      setModal(current => ({ ...current, error: error.message }));
    }
  }

  async function updateRequest(request, status) {
    try {
      await apiRequest(`/api/requests/${encodeURIComponent(request.id)}`, {
        user,
        method: 'PUT',
        body: { status },
      });
      setNotice(`Request ${status.toLowerCase()}.`);
      await refresh();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function deleteRequest(request) {
    if (!window.confirm(`Delete the request for ${request.patient}?`)) return;
    try {
      await apiRequest(`/api/requests/${encodeURIComponent(request.id)}`, { user, method: 'DELETE' });
      setNotice('Request deleted.');
      await refresh();
    } catch (error) {
      setNotice(error.message);
    }
  }

  function openInventoryForm(item = null) {
    setModal({
      kind: 'inventory',
      item,
      group: item?.group || GROUPS.find(group => !inventory.some(entry => entry.group === group)) || '',
      units: item?.units ?? '',
      threshold: item?.threshold ?? '',
      error: '',
    });
  }

  if (!user) {
    return (
      <LoginScreen
        form={loginForm}
        setForm={setLoginForm}
        error={loginError}
        onSubmit={handleLogin}
        demoAccounts={DEMO_ACCOUNTS}
        setDemo={credentials => { setLoginForm(credentials); setLoginError(''); }}
      />
    );
  }

  const pageTitle = { overview: 'Overview', inventory: 'Blood inventory', requests: 'Blood requests', compatibility: 'Blood compatibility' }[page] || 'Overview';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={event => { event.preventDefault(); setPage('overview'); }}>
          <span className="brand-mark"><Icon name="heart" size={21} /></span>
          <span>bloodline<span className="brand-period">.</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(item => (
            <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setQuery(''); }}>
              <Icon name={item.icon} size={19} /><span>{item.label}</span>
              {item.id === 'requests' && totals.pending > 0 && <span className="nav-count">{totals.pending}</span>}
            </button>
          ))}
          {isAdmin && (
            <button className={`nav-item ${page === 'compatibility' ? 'active' : ''}`} onClick={() => { setPage('compatibility'); setQuery(''); }}>
              <Icon name="users" size={19} /><span>Compatibility</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Icon name="heart" size={17} /></div>
            <strong>Every drop counts</strong>
            <p>Keep your inventory up to date and help save lives.</p>
            {isAdmin && <button onClick={() => openInventoryForm()} className="help-link" disabled={!hasUntrackedGroup}>Add blood stock <Icon name="arrow" size={15} /></button>}
          </div>
          <button className="profile-button" onClick={signOut}>
            <span className="avatar">{initials(user.name)}</span>
            <span className="profile-copy"><strong>{user.name}</strong><small>{isAdmin ? 'Administrator' : 'Member'}</small></span>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-right">
            <span className={`live-status ${loadError ? 'offline' : loading ? 'connecting' : ''}`}><span /> {loadError ? 'API unavailable' : loading ? 'Connecting…' : 'API connected'}</span>
            <span className="topbar-divider" />
            <button className="topbar-avatar" aria-label="Sign out" title="Sign out" onClick={signOut}>{initials(user.name)}</button>
          </div>
        </header>

        <div className="page-content">
          {notice && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={15} /></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><Icon name="close" size={15} /></button></div>}
          {loadError && <div className="error-banner" role="alert"><Icon name="alert" size={18} /><span>{loadError}</span><button onClick={() => refresh()}>Try again</button></div>}

          <div className="page-heading">
            <div>
              <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
              <h1>{page === 'overview' ? `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}` : pageTitle}<span className="heading-period">.</span></h1>
              <p className="heading-subtitle">{page === 'overview' ? 'Here’s what’s happening with your blood supply today.' : page === 'inventory' ? 'Monitor stock levels and keep every blood type accounted for.' : page === 'requests' ? (isAdmin ? 'Review incoming requests and manage their status.' : 'Track your requests or submit a new one.') : 'See which blood types can donate to and receive from each other.'}</p>
            </div>
            <div className="heading-actions">
              {page === 'overview' && <button className="button button-secondary refresh-button" onClick={() => refresh()} disabled={loading}><span className={loading ? 'spin' : ''}>↻</span> Refresh</button>}
              {page === 'inventory' && isAdmin && <button className="button button-primary" onClick={() => openInventoryForm()} disabled={!hasUntrackedGroup} title={!hasUntrackedGroup ? 'All blood groups are already in the inventory.' : undefined}><Icon name="plus" size={17} /> Add blood stock</button>}
              {page === 'requests' && <button className="button button-primary" onClick={() => setModal({ kind: 'request', patient: '', hospital: '', group: 'O+', units: 1, error: '' })}><Icon name="plus" size={17} /> New request</button>}
            </div>
          </div>

          {page === 'overview' && (
            <Overview
              inventory={inventory}
              requests={requests}
              totals={totals}
              isAdmin={isAdmin}
              loading={loading}
              onGo={setPage}
              onAddInventory={() => openInventoryForm()}
              onNewRequest={() => setModal({ kind: 'request', patient: '', hospital: '', group: 'O+', units: 1, error: '' })}
              canAddInventory={hasUntrackedGroup}
            />
          )}
          {page === 'inventory' && (
            <InventoryPage
              inventory={visibleInventory}
              allInventory={inventory}
              query={query}
              setQuery={setQuery}
              isAdmin={isAdmin}
              onEdit={openInventoryForm}
              onDelete={deleteInventory}
              loading={loading}
            />
          )}
          {page === 'requests' && (
            <RequestsPage
              requests={visibleRequests}
              query={query}
              setQuery={setQuery}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              isAdmin={isAdmin}
              onUpdate={updateRequest}
              onDelete={deleteRequest}
              loading={loading}
            />
          )}
          {page === 'compatibility' && isAdmin && <CompatibilityPage compatibility={compatibility} />}
          <footer className="page-footer"><span>Bloodline <span className="footer-dot">•</span> Blood inventory management</span><span>Made for better care</span></footer>
        </div>
      </main>

      {modal && (
        <Modal onClose={() => setModal(null)} title={modal.kind === 'inventory' ? (modal.item ? 'Edit blood stock' : 'Add blood stock') : 'New blood request'} subtitle={modal.kind === 'inventory' ? 'Update available units and low-stock threshold.' : 'Tell us where the blood is needed.'}>
          {modal.kind === 'inventory' ? (
            <form onSubmit={submitInventory} className="form-stack">
              <label>Blood group
                <select required value={modal.group} onChange={event => setModal({ ...modal, group: event.target.value })}>
                  {GROUPS.filter(group => modal.item?.group === group || !inventory.some(item => item.group === group)).map(group => <option key={group} value={group}>{group}</option>)}
                </select>
              </label>
              <div className="form-row">
                <label>Units in stock<input type="number" min="0" step="1" required value={modal.units} onChange={event => setModal({ ...modal, units: event.target.value })} placeholder="e.g. 24" /></label>
                <label>Low-stock alert<input type="number" min="0" step="1" required value={modal.threshold} onChange={event => setModal({ ...modal, threshold: event.target.value })} placeholder="e.g. 10" /></label>
              </div>
              {modal.error && <p className="form-error" role="alert">{modal.error}</p>}
              <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary">{modal.item ? 'Save changes' : 'Add to inventory'}</button></div>
            </form>
          ) : (
            <form onSubmit={submitRequest} className="form-stack">
              <label>Patient name<input required maxLength="100" value={modal.patient} onChange={event => setModal({ ...modal, patient: event.target.value })} placeholder="Full name" /></label>
              <label>Hospital or clinic<input required maxLength="120" value={modal.hospital} onChange={event => setModal({ ...modal, hospital: event.target.value })} placeholder="Where is the patient receiving care?" /></label>
              <div className="form-row">
                <label>Blood group<select required value={modal.group} onChange={event => setModal({ ...modal, group: event.target.value })}>{GROUPS.map(group => <option key={group}>{group}</option>)}</select></label>
                <label>Units needed<input type="number" min="1" step="1" required value={modal.units} onChange={event => setModal({ ...modal, units: event.target.value })} /></label>
              </div>
              {modal.error && <p className="form-error" role="alert">{modal.error}</p>}
              <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary">Submit request</button></div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}

function LoginScreen({ form, setForm, error, onSubmit, setDemo, demoAccounts }) {
  return (
    <main className="login-screen">
      <section className="login-art">
        <a className="brand brand-light" href="#"><span className="brand-mark"><Icon name="heart" size={21} /></span><span>bloodline<span className="brand-period">.</span></span></a>
        <div className="art-copy">
          <div className="art-label"><span /> A little goes a long way</div>
          <h1>One community.<br />A thousand <em>second chances.</em></h1>
          <p>Bring blood inventory and care teams together. Make every unit count when it matters most.</p>
        </div>
        <div className="art-bottom">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="blood-drop"><Icon name="drop" size={72} /></div>
          <div className="quote-card"><span className="quote-heart"><Icon name="heart" size={17} /></span><div><strong>“Every blood donor is a hero.”</strong><small>Thank you for making a difference.</small></div></div>
          <div className="art-caption">CARE THAT CONNECTS <span>•</span> LIVES THAT CONTINUE</div>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-brand"><a className="brand" href="#"><span className="brand-mark"><Icon name="heart" size={21} /></span><span>bloodline<span className="brand-period">.</span></span></a></div>
          <div className="login-overline">WELCOME BACK</div>
          <h2>Sign in to your account</h2>
          <p className="login-intro">Enter your details below to access your workspace.</p>
          <form onSubmit={onSubmit} className="login-form">
            <label>Username<input autoComplete="username" required value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} placeholder="Enter your username" /></label>
            <label>Password<input autoComplete="current-password" type="password" required value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} placeholder="Enter your password" /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary login-submit">Sign in <Icon name="arrow" size={17} /></button>
          </form>
          {demoAccounts.length > 0 && <>
            <div className="demo-divider"><span /> <small>QUICK DEMO ACCESS</small> <span /></div>
            <div className="demo-buttons">
              {demoAccounts.map(account => <button key={account.username} type="button" onClick={() => setDemo({ username: account.username, password: account.password })}><span className={`demo-avatar ${account.username === 'admin' ? 'admin-demo' : 'user-demo'}`}>{account.initial}</span><span><strong>{account.label}</strong><small>{account.detail}</small></span><Icon name="arrow" size={16} /></button>)}
            </div>
          </>}
          <p className="login-footnote"><Icon name="heart" size={14} /> A secure workspace for a more caring community</p>
        </div>
        <div className="login-copyright">© 2026 Bloodline <span>•</span> Built for better care</div>
      </section>
    </main>
  );
}

function Overview({ inventory, requests, totals, isAdmin, loading, onGo, onAddInventory, onNewRequest, canAddInventory }) {
  const lowStock = inventory.filter(item => item.units <= item.threshold);
  const recentRequests = requests.slice(0, 4);
  return (
    <>
      <section className="stats-grid">
        <StatCard label="Total blood units" value={totals.units.toLocaleString()} helper="Across all blood groups" icon="drop" accent="red" />
        <StatCard label="Blood groups tracked" value={inventory.length} helper="Of 8 possible blood types" icon="grid" accent="blue" />
        <StatCard label="Low stock alerts" value={totals.low} helper={totals.low ? 'Needs attention soon' : 'All groups above threshold'} icon="alert" accent={totals.low ? 'orange' : 'green'} />
        <StatCard label="Pending requests" value={totals.pending} helper={isAdmin ? 'Awaiting your review' : 'Waiting for a response'} icon="clock" accent="purple" />
      </section>

      <section className="content-grid overview-grid">
        <div className="panel inventory-preview">
          <div className="panel-heading">
            <div><h2>Blood availability</h2><p>Current units by blood group</p></div>
            <button className="text-button" onClick={() => onGo('inventory')}>View inventory <Icon name="arrow" size={15} /></button>
          </div>
          {loading && inventory.length === 0 ? <LoadingRows /> : inventory.length === 0 ? <EmptyState title="No stock recorded yet" detail="Add inventory to see availability here." action={isAdmin ? onAddInventory : null} actionLabel="Add stock" /> : (
            <div className="availability-list">
              {inventory.map(item => {
                const low = item.units <= item.threshold;
                const max = Math.max(...inventory.map(stock => stock.units), 1);
                return <div className="availability-row" key={item.id}>
                  <BloodBadge group={item.group} />
                  <div className="availability-bar-wrap"><div className="availability-meta"><span>{low ? 'Low stock' : 'In stock'}</span><span>{item.units} units</span></div><div className="progress-track"><span className={low ? 'progress-low' : ''} style={{ width: `${Math.max(4, item.units / max * 100)}%` }} /></div></div>
                  {low && <span className="low-pill">Low</span>}
                </div>;
              })}
            </div>
          )}
        </div>
        <div className="side-stack">
          <div className="urgent-card">
            <div className="urgent-top"><span className="urgent-icon"><Icon name="heart" size={18} /></span><span className="urgent-tag">LIVE SUMMARY</span></div>
            <h2>{totals.units.toLocaleString()} <span>units</span></h2>
            <p>ready to help patients in your community.</p>
            <div className="urgent-divider" />
            <div className="urgent-foot"><span><span className="live-dot" /> Inventory is up to date</span><Icon name="check" size={16} /></div>
          </div>
          <div className="quick-action-card">
            <div className="quick-icon"><Icon name="plus" size={18} /></div><div><strong>{isAdmin ? 'Update blood stock' : 'Request blood'}</strong><p>{isAdmin ? 'Keep availability current' : 'Start a new patient request'}</p></div>
            <button aria-label={isAdmin ? 'Update blood stock' : 'Request blood'} onClick={isAdmin ? onAddInventory : onNewRequest} disabled={isAdmin && !canAddInventory}><Icon name="arrow" size={17} /></button>
          </div>
        </div>
      </section>

      <section className="panel requests-preview">
        <div className="panel-heading">
          <div><h2>{isAdmin ? 'Recent requests' : 'Your recent requests'}</h2><p>{isAdmin ? 'Latest requests from your community' : 'Keep track of your patient requests'}</p></div>
          <button className="text-button" onClick={() => onGo('requests')}>View all requests <Icon name="arrow" size={15} /></button>
        </div>
        {recentRequests.length === 0 ? <EmptyState title="No requests yet" detail={isAdmin ? 'New requests will appear here.' : 'Submit a request and track its progress here.'} action={onNewRequest} actionLabel="Create a request" /> : <RequestTable requests={recentRequests} isAdmin={isAdmin} compact />}
      </section>
      {lowStock.length > 0 && <div className="low-stock-note"><span className="low-note-icon"><Icon name="alert" size={16} /></span><span><strong>{lowStock.length} blood group{lowStock.length === 1 ? '' : 's'} below threshold</strong> — {lowStock.map(item => item.group).join(', ')} stock is running low.</span><button onClick={() => onGo('inventory')}>Review stock <Icon name="arrow" size={14} /></button></div>}
    </>
  );
}

function StatCard({ label, value, helper, icon, accent }) {
  return <article className="stat-card"><div className={`stat-icon ${accent}`}><Icon name={icon} size={19} /></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-helper">{helper}</div></article>;
}

function InventoryPage({ inventory, allInventory, query, setQuery, isAdmin, onEdit, onDelete, loading }) {
  return (
    <section className="panel data-panel">
      <div className="table-toolbar">
        <div className="result-count"><strong>{allInventory.length}</strong> blood groups <span>·</span> <strong>{allInventory.reduce((sum, item) => sum + item.units, 0).toLocaleString()}</strong> total units</div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search blood group" />
      </div>
      {loading && allInventory.length === 0 ? <LoadingRows /> : inventory.length === 0 ? <EmptyState title={query ? 'No matching blood groups' : 'No inventory available'} detail={query ? 'Try another blood group.' : 'Inventory will appear once the backend has stock.'} /> : (
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Blood group</th><th>Availability</th><th>Units in stock</th><th>Alert threshold</th><th>Last updated</th>{isAdmin && <th className="actions-heading">Actions</th>}</tr></thead>
          <tbody>{inventory.map(item => {
            const low = item.units <= item.threshold;
            return <tr key={item.id}>
              <td><div className="table-group"><BloodBadge group={item.group} /><span><strong>{item.group}</strong><small>{item.group.endsWith('-') ? 'Rh negative' : 'Rh positive'}</small></span></div></td>
              <td><span className={`status-pill ${low ? 'status-low' : 'status-available'}`}><span />{low ? 'Low stock' : 'Available'}</span></td>
              <td><strong className={low ? 'units-low' : 'units-normal'}>{item.units}</strong><span className="units-suffix"> units</span></td>
              <td>{item.threshold} units</td><td>{formatDate(item.updatedAt)}</td>
              {isAdmin && <td><div className="row-actions"><button title="Edit stock" aria-label={`Edit ${item.group}`} onClick={() => onEdit(item)}><Icon name="edit" size={16} /></button><button title="Delete stock" aria-label={`Delete ${item.group}`} onClick={() => onDelete(item)}><Icon name="trash" size={16} /></button></div></td>}
            </tr>;
          })}</tbody>
        </table></div>
      )}
      <div className="table-footnote"><Icon name="alert" size={15} /><span>Stock is marked low when units meet or fall below the alert threshold.</span></div>
    </section>
  );
}

function RequestsPage({ requests, query, setQuery, statusFilter, setStatusFilter, isAdmin, onUpdate, onDelete, loading }) {
  return (
    <section className="panel data-panel">
      <div className="table-toolbar request-toolbar">
        <div className="result-count"><strong>{requests.length}</strong> request{requests.length === 1 ? '' : 's'} shown</div>
        <div className="toolbar-filters">
          <SearchBox value={query} onChange={setQuery} placeholder="Search requests" />
          <select className="filter-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option>All requests</option><option>Pending</option><option>Approved</option><option>Declined</option>
          </select>
        </div>
      </div>
      {loading && requests.length === 0 ? <LoadingRows /> : requests.length === 0 ? <EmptyState title="No requests found" detail={query || statusFilter !== 'All requests' ? 'Try changing your search or filter.' : isAdmin ? 'There are no blood requests yet.' : 'Your blood requests will appear here.'} /> : (
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Patient</th>{isAdmin && <th>Requested by</th>}<th>Blood group</th><th>Units</th><th>Hospital</th><th>Status</th><th>Requested</th>{isAdmin && <th className="actions-heading">Actions</th>}</tr></thead>
          <tbody>{requests.map(request => <tr key={request.id}>
            <td><div className="patient-cell"><span className="patient-avatar">{initials(request.patient)}</span><strong>{request.patient}</strong></div></td>
            {isAdmin && <td>{request.username}</td>}
            <td><BloodBadge group={request.group} /></td><td><strong>{request.units}</strong><span className="units-suffix"> units</span></td><td>{request.hospital}</td>
            <td><RequestStatus status={request.status} /></td><td>{formatDate(request.createdAt)}</td>
            {isAdmin && <td><div className="row-actions request-actions">
              {request.status === 'Pending' && <><button className="approve-action" title="Approve request" aria-label={`Approve request for ${request.patient}`} onClick={() => onUpdate(request, 'Approved')}><Icon name="check" size={16} /></button><button title="Decline request" aria-label={`Decline request for ${request.patient}`} onClick={() => onUpdate(request, 'Declined')}><Icon name="close" size={16} /></button></>}
              <button title="Delete request" aria-label={`Delete request for ${request.patient}`} onClick={() => onDelete(request)}><Icon name="trash" size={16} /></button>
            </div></td>}
          </tr>)}</tbody>
        </table></div>
      )}
      <div className="table-footnote"><Icon name="heart" size={15} /><span>{isAdmin ? 'Review each request carefully before updating its status.' : 'Request status is updated by your care team.'}</span></div>
    </section>
  );
}

function RequestTable({ requests, isAdmin, compact = false }) {
  return <div className="table-wrap"><table className={`data-table ${compact ? 'compact-table' : ''}`}>
    <thead><tr><th>Patient</th>{isAdmin && <th>Requested by</th>}<th>Blood group</th><th>Units</th><th>Status</th><th>Requested</th></tr></thead>
    <tbody>{requests.map(request => <tr key={request.id}><td><div className="patient-cell"><span className="patient-avatar">{initials(request.patient)}</span><strong>{request.patient}</strong></div></td>{isAdmin && <td>{request.username}</td>}<td><BloodBadge group={request.group} /></td><td><strong>{request.units}</strong><span className="units-suffix"> units</span></td><td><RequestStatus status={request.status} /></td><td>{formatDate(request.createdAt)}</td></tr>)}</tbody>
  </table></div>;
}

function CompatibilityPage({ compatibility }) {
  return <section className="compatibility-grid">
    {compatibility.map(item => <article className="compat-card" key={item.group}>
      <div className="compat-header"><BloodBadge group={item.group} /><span className="compat-caption">BLOOD TYPE</span></div>
      <div className="compat-line"><span>Can donate to</span><div className="group-chips">{item.canDonateTo.map(group => <span key={group}>{group}</span>)}</div></div>
      <div className="compat-line"><span>Can receive from</span><div className="group-chips">{item.canReceiveFrom.map(group => <span key={group}>{group}</span>)}</div></div>
    </article>)}
    {compatibility.length === 0 && <div className="panel"><LoadingRows /></div>}
    <div className="compat-note"><span className="compat-note-icon"><Icon name="heart" size={17} /></span><p><strong>Compatibility matters.</strong> Always confirm patient needs and follow clinical protocols before matching blood types.</p></div>
  </section>;
}

function BloodBadge({ group }) {
  return <span className={`blood-badge ${group?.includes('-') ? 'negative' : 'positive'}`}>{group}</span>;
}

function RequestStatus({ status }) {
  const variant = status === 'Approved' ? 'status-approved' : status === 'Declined' ? 'status-declined' : 'status-pending';
  return <span className={`status-pill ${variant}`}><span />{status}</span>;
}

function SearchBox({ value, onChange, placeholder }) {
  return <label className="search-box"><Icon name="search" size={17} /><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} /><span className="sr-only">Search</span></label>;
}

function EmptyState({ title, detail, action, actionLabel }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name="drop" size={22} /></span><strong>{title}</strong><p>{detail}</p>{action && <button className="button button-secondary" onClick={action}>{actionLabel}</button>}</div>;
}

function LoadingRows() {
  return <div className="loading-rows" aria-label="Loading"><span /><span /><span /></div>;
}

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    function onKeyDown(event) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" size={19} /></button></div>
      {children}
    </section>
  </div>;
}

export default App;
