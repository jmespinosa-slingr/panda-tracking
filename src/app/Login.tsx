import { useState, type FormEvent } from 'react';
import { login, storedEmail, useSession } from '@/api/session';

export function Login() {
    const pending = useSession(state => state.pending);
    const [email, setEmail] = useState(storedEmail);
    const [password, setPassword] = useState('');
    const submit = (event: FormEvent) => {
        event.preventDefault();
        void login(email, password);
    };
    return (
        <div className="card shadow-sm" id="login">
            <div className="card-header"><h5 className="card-title mb-0">Solutions Login</h5></div>
            <form onSubmit={submit}>
                <div className="card-body">
                    <div className="mb-3">
                        <label htmlFor="email" className="form-label">Email <span className="text-danger">*</span></label>
                        <input id="email" name="email" type="email" className="form-control" placeholder="your@email.com" autoComplete="username" required disabled={pending} value={email} onChange={event => setEmail(event.target.value)} />
                    </div>
                    <div className="mb-3">
                        <label htmlFor="password" className="form-label">Password <span className="text-danger">*</span></label>
                        <input id="password" name="password" type="password" className="form-control" autoComplete="current-password" required disabled={pending} value={password} onChange={event => setPassword(event.target.value)} />
                    </div>
                    <button type="submit" className="mt-2 btn btn-primary w-100" disabled={pending}>
                        {pending ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Signing in…</> : 'Sign in to Solutions'}
                    </button>
                </div>
            </form>
            <div className="card-footer text-body-secondary small">
                <p className="mb-0">
                    <i className="bi bi-info-circle-fill me-1" />{' '}
                    This third-party app sends your credentials to Solutions to sign in; it does not save your password. Your session token and preferences are saved in this browser. The app is not created or endorsed by the Solutions team.{' '}
                    <a href="https://github.com/jmespinosa-slingr/panda-tracking" target="_blank" rel="noopener noreferrer">Review the source code</a>.
                </p>
            </div>
        </div>
    );
}
