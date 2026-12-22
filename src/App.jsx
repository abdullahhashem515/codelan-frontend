// src/App.jsx
import { Suspense, useState, useEffect } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useLang } from './context/LangContext';
import ScrollToTop from './components/ScrollToTop';
import SmoothScrollProvider from './components/SmoothScrollProvider';
import BrandedLoader from './components/BrandedLoader';
import { withMotion } from './utils/withMotion';

// The floating contact button animates with framer-motion; it loads after the
// first paint instead of holding it up.
const ContactFab = lazyWithRetry(withMotion(() => import('./components/ContactFab')));

// Public pages — the home page eager (first thing users see). The project page
// was eager too, so every home visit downloaded and parsed it (with its gallery
// and video player) before the first paint; it now loads when opened, and is
// fetched ahead at idle so opening a work stays instant (see below).
import Home from './pages/Home';
const loadProjectDetails = withMotion(() => import('./pages/ProjectDetails'));
const ProjectDetails = lazyWithRetry(loadProjectDetails);
if (typeof window !== 'undefined') {
  const ahead = () => { loadProjectDetails().catch(() => {}); };
  if (window.requestIdleCallback) window.requestIdleCallback(ahead, { timeout: 8000 });
  else window.setTimeout(ahead, 5000);
}
// Lazy: the article body renderer is only needed once a visitor opens a post.
const ArticleDetails = lazyWithRetry(withMotion(() => import('./pages/ArticleDetails')));
const Projects = lazyWithRetry(withMotion(() => import('./pages/Projects')));
const ServiceDetails = lazyWithRetry(withMotion(() => import('./pages/ServiceDetails')));
const Privacy = lazyWithRetry(withMotion(() => import('./pages/Privacy')));
const NotFound = lazyWithRetry(withMotion(() => import('./pages/NotFound')));

// Admin pages — lazy loaded (not needed on public site)
// The admin pages render inside AdminLayout, so its MotionConfig covers them.
const Login           = lazyWithRetry(withMotion(() => import('./pages/admin/Login')));
const AdminLayout     = lazyWithRetry(withMotion(() => import('./layouts/AdminLayout')));
const Dashboard       = lazyWithRetry(() => import('./pages/admin/Dashboard'));
const ManageServices  = lazyWithRetry(() => import('./pages/admin/ManageServices'));
const ManageProjects  = lazyWithRetry(() => import('./pages/admin/ManageProjects'));
const ManageMethodology  = lazyWithRetry(() => import('./pages/admin/ManageMethodology'));
const ManageTestimonials = lazyWithRetry(() => import('./pages/admin/ManageTestimonials'));
const ManageArticles  = lazyWithRetry(() => import('./pages/admin/ManageArticles'));
const ManageRequests  = lazyWithRetry(() => import('./pages/admin/ManageRequests'));
const ManageAchievements = lazyWithRetry(() => import('./pages/admin/ManageAchievements'));
const GeneralSettings = lazyWithRetry(() => import('./pages/admin/GeneralSettings'));

const AdminFallback = () => <BrandedLoader />;

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  return children;
};

// Fade/slide transition wrapper for public pages only — admin keeps instant swaps.
// A CSS entrance (index.css: page-in), replayed on every route change because
// the Routes below are keyed by path. There is no exit animation any more: it
// needed framer-motion's AnimatePresence on the first screen, and it delayed
// every navigation by its own length.
// Not on the first page of a visit: there the page is already arriving, and
// starting it at opacity 0 only delayed its first meaningful paint.
let hasNavigated = false;
const PageTransition = ({ children }) => {
  const [animate] = useState(() => hasNavigated);
  useEffect(() => { hasNavigated = true; }, []);
  return (
    <div className={animate ? 'animate-[page-in_250ms_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none' : undefined}>
      {children}
    </div>
  );
};

// Dedicated Routes for the public marketing site so page transitions never
// touch admin routing (which relies on AdminLayout staying mounted across
// nested navigation). Ranked below the more specific /admin/* routes below.
const PublicSite = () => {
  const location = useLocation();
  return (
    <>
      <>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<PageTransition><Home /></PageTransition>} />
          <Route path="/projects/:id" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <ProjectDetails />
              </Suspense>
            </PageTransition>
          } />
          <Route path="/privacy" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <Privacy />
              </Suspense>
            </PageTransition>
          } />
          <Route path="/projects" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <Projects />
              </Suspense>
            </PageTransition>
          } />
          <Route path="/services/:slug" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <ServiceDetails />
              </Suspense>
            </PageTransition>
          } />
          <Route path="/blog/:slug" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <ArticleDetails />
              </Suspense>
            </PageTransition>
          } />
          <Route path="*" element={
            <PageTransition>
              <Suspense fallback={<AdminFallback />}>
                <NotFound />
              </Suspense>
            </PageTransition>
          } />
        </Routes>
      </>
      <Suspense fallback={null}><ContactFab /></Suspense>
    </>
  );
};

function App() {
  const { lang } = useLang();

  return (
    <BrowserRouter>
      <SmoothScrollProvider>
        <ScrollToTop />
          <div className={`min-h-screen bg-white dark:bg-[#050810] text-gray-900 dark:text-slate-100 ${lang === 'ar' ? 'font-arabic' : 'font-english'} text-start selection:bg-blue-500/30 overflow-x-clip`}>
            <Routes>

              {/* 2. صفحة تسجيل الدخول */}
              <Route path="/admin/login" element={
                <Suspense fallback={<AdminFallback />}>
                  <Login />
                </Suspense>
              } />

              {/* 3. لوحة التحكم (محمية) */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <Suspense fallback={<AdminFallback />}>
                      <AdminLayout />
                    </Suspense>
                  </ProtectedRoute>
                }
              >
                <Route index                element={<Suspense fallback={<AdminFallback />}><Dashboard /></Suspense>} />
                <Route path="services"      element={<Suspense fallback={<AdminFallback />}><ManageServices /></Suspense>} />
                <Route path="projects"      element={<Suspense fallback={<AdminFallback />}><ManageProjects /></Suspense>} />
                <Route path="methodology"   element={<Suspense fallback={<AdminFallback />}><ManageMethodology /></Suspense>} />
                <Route path="testimonials"  element={<Suspense fallback={<AdminFallback />}><ManageTestimonials /></Suspense>} />
                <Route path="articles"      element={<Suspense fallback={<AdminFallback />}><ManageArticles /></Suspense>} />
                <Route path="requests"      element={<Suspense fallback={<AdminFallback />}><ManageRequests /></Suspense>} />
                <Route path="achievements"  element={<Suspense fallback={<AdminFallback />}><ManageAchievements /></Suspense>} />
                <Route path="settings"      element={<Suspense fallback={<AdminFallback />}><GeneralSettings /></Suspense>} />
              </Route>

              {/* 1. الموقع العام + 4. صفحة 404 (كلاهما داخل PublicSite بحركة انتقال) */}
              <Route path="/*" element={<PublicSite />} />

            </Routes>
          </div>
      </SmoothScrollProvider>
    </BrowserRouter>
  );
}

export default App;
