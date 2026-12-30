import { Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { queryClient } from '@/api/queryClient';
import { useSession } from '@/api/session';
import { ToastContainer } from '@/shared/ui/toasts';
import { BackToTop, Footer } from './Footer';
import { Login } from './Login';
import { modules, pages } from './modules';
import { Navbar } from './Navbar';

export function App() {
    const signedIn = useSession(state => state.user !== null);
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <Navbar />
                {signedIn && modules.map(({ id, Overlay }) => Overlay && <Overlay key={id} />)}
                <main className="container pb-5">
                    {signedIn ? (
                        <Suspense>
                            <Routes>
                                {pages.map(({ id, path, Component }) => <Route key={id} path={path} element={<Component />} />)}
                                <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                        </Suspense>
                    ) : <Login />}
                </main>
                <BackToTop />
                <Footer />
                <ToastContainer />
            </BrowserRouter>
        </QueryClientProvider>
    );
}
