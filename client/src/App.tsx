/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import ErrorBoundary from "./components/ErrorBoundary";
import SensitiveAction from "./components/SensitiveAction";
import Home from "./pages/Home";
import PublicPage from "./pages/PublicPage";
const Workspace = lazy(() => import("./pages/Workspace"));
const Auth = lazy(() => import("./pages/Auth"));
const Phone = lazy(() => import("./pages/Phone"));
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function Loading() {
  return (
    <div className="page-loading" role="status">
      <div className="skeleton" />
      <p>Getting things ready…</p>
    </div>
  );
}
export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollReset />
        <SensitiveAction />
        <Toaster position="top-center" richColors />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            {[
              "/login",
              "/signup",
              "/forgot-password",
              "/reset-password/:token",
              "/invite/:token",
            ].map(path => (
              <Route key={path} path={path} element={<Auth />} />
            ))}
            {["/app/*", "/console/*", "/vendor/*", "/admin/*"].map(path => (
              <Route key={path} path={path} element={<Workspace />} />
            ))}
            <Route path="/phone/:seniorSlug" element={<Phone />} />
            <Route path="/:page" element={<PublicPage />} />
            <Route path="*" element={<PublicPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
