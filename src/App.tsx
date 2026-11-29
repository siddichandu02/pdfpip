import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AnimatedOutlet } from './components/layout/AnimatedOutlet';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { CommandCenter } from './components/palette/CommandCenter';
import { PipDash } from './components/pip/PipDash';
import { OfflineNotice } from './offline/OfflineNotice';
import { MeshBackground } from './components/layout/MeshBackground';
import { MAIN_ID, SkipLink } from './components/layout/SkipLink';
import Home from './routes/Home';
import NotFound from './routes/NotFound';
import ToolPage from './routes/ToolPage';

// The scene bench pulls in every wait scene, so it loads only when visited.
const PipLab = lazy(() => import('./routes/PipLab'));
// Pages about the site itself are rarely the first stop, so they load on visit too.
const Privacy = lazy(() => import('./routes/Privacy'));
const Faq = lazy(() => import('./routes/Faq'));
const About = lazy(() => import('./routes/About'));

const later = (page: ReactNode) => <Suspense fallback={null}>{page}</Suspense>;

function Layout() {
  return (
    <>
      <MeshBackground />
      <SkipLink />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Header />
        <main id={MAIN_ID} tabIndex={-1} className="flex-1 overflow-x-clip outline-none">
          <AnimatedOutlet />
        </main>
        <Footer />
      </div>
      <CommandCenter />
      <OfflineNotice />
      <PipDash />
    </>
  );
}

/** Route table. The router itself comes from main.tsx (or a test). */
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="tools/:id" element={<ToolPage />} />
        <Route path="privacy" element={later(<Privacy />)} />
        <Route path="faq" element={later(<Faq />)} />
        <Route path="about" element={later(<About />)} />
        <Route path="lab/pip" element={later(<PipLab />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
