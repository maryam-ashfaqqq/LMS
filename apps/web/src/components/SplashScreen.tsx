export function SplashScreen({ leaving = false }: { leaving?: boolean }) {
  return (
    <div
      className={`fixed inset-0 z-[80] flex items-center justify-center bg-[#6E224F] transition-opacity duration-700 ${leaving ? 'opacity-0' : 'opacity-100'}`}
      role="status"
      aria-live="polite"
      aria-label="LearnHub"
    >
      <p className="learnhub-splash-word px-6 text-center font-display text-5xl font-bold tracking-tight text-white sm:text-7xl md:text-8xl">
        LearnHub.
      </p>
    </div>
  );
}
