import Dropdown from 'react-bootstrap/Dropdown';
import { Link, NavLink } from 'react-router';
import { logout, useSession } from '@/api/session';
import { toggleKeybindings, toggleTheme, useAppPreferences } from '@/shared/preferences/appPreferences';
import { modules, pages } from './modules';

function SettingToggle({ active, icon, label, onClick }: { active: boolean; icon: string; label: string; onClick: () => void }) {
    return (
        <li>
            <button type="button" className={`btn btn-sm navbar-setting-toggle ${active ? 'btn-secondary' : 'btn-outline-secondary'}`} aria-pressed={active} onClick={onClick}>
                <i className={`bi ${icon}`} aria-hidden="true" /><span>{label}</span>
            </button>
        </li>
    );
}

export function Navbar() {
    const user = useSession(state => state.user);
    const { theme, keybindingsEnabled } = useAppPreferences();
    const dark = theme === 'dark';
    const variant = dark ? 'outline-light' : 'outline-dark';

    return (
        <header>
            <nav className={`navbar navbar-expand-lg mb-4 shadow-sm ${dark ? 'navbar-dark bg-dark' : 'navbar-light bg-light border-bottom'}`}>
                <div className="container">
                    <div className="d-flex flex-wrap align-items-center">
                        <Link className="navbar-brand fw-bold" to="/">
                            <img src="/img/hourglass-done.png" alt="Logo" width="24" height="24" className="d-inline-block align-text-top me-2" />{' '}
                            Panda Tracking
                        </Link>
                        {user && pages.length > 1 && (
                            <div className="navbar-nav flex-row gap-3">
                                {pages.map(({ id, path, icon, label }) => (
                                    <NavLink key={id} to={path} end className="nav-link text-nowrap"><i className={`bi ${icon} me-1`} aria-hidden="true" />{label}</NavLink>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="navbar-controls">
                        {modules.map(({ id, NavbarAction }) => NavbarAction && <NavbarAction key={id} />)}
                        <Dropdown align="end" autoClose="outside">
                            <Dropdown.Toggle size="sm" variant={variant} className="navbar-action" aria-label="Settings">
                                <i className="bi bi-gear" aria-hidden="true" /><span>Settings</span>
                            </Dropdown.Toggle>
                            <Dropdown.Menu as="ul" className="navbar-settings-menu">
                                <SettingToggle active={keybindingsEnabled} icon="bi-keyboard" label="Shortcuts" onClick={toggleKeybindings} />
                                <SettingToggle active={dark} icon={dark ? 'bi-moon-stars-fill' : 'bi-sun-fill'} label="Dark mode" onClick={toggleTheme} />
                            </Dropdown.Menu>
                        </Dropdown>
                        {user && (
                            <Dropdown align="end">
                                <Dropdown.Toggle size="sm" variant={variant} className="navbar-action" title="User account" aria-label="User account">
                                    <i className="bi bi-person-circle" aria-hidden="true" /><span className="d-none d-sm-inline">{user.firstName}</span>
                                </Dropdown.Toggle>
                                <Dropdown.Menu className="navbar-user-menu">
                                    <Dropdown.Item as="button" type="button" className="text-danger" onClick={logout}>
                                        <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />Sign out
                                    </Dropdown.Item>
                                </Dropdown.Menu>
                            </Dropdown>
                        )}
                    </div>
                </div>
            </nav>
        </header>
    );
}
