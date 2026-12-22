// What shows while a page's code downloads: the same screen as the first load
// (index.html, #boot-loader) — the logo over a thin running line, in the
// page's theme. Quiet on purpose: no pulsing, no rings. Uses the 96px logo in
// /public (4 KB): this screen exists because something else is still loading.
const BrandedLoader = () => (
  <div role="status" className="min-h-screen bg-white dark:bg-[#050810] flex flex-col items-center justify-center gap-[22px]">
    <img src="/logo-96.png" alt="" width="56" height="56" decoding="async" className="w-14 h-14 object-contain" />
    <span aria-hidden="true" className="relative w-28 h-0.5 rounded-sm bg-gray-200 dark:bg-white/10 overflow-hidden">
      <span className="absolute left-0 inset-y-0 w-[40%] rounded-sm bg-[#0158B0] dark:bg-[#1a7fff] animate-[loader-slide_1.1s_cubic-bezier(0.65,0,0.35,1)_infinite] motion-reduce:animate-none motion-reduce:w-full motion-reduce:opacity-50" />
    </span>
    <span className="sr-only">جاري التحميل… Loading…</span>
  </div>
);

export default BrandedLoader;
