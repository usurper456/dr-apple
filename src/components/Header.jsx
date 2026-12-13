import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { siteConfig } from '@/data/siteConfig';

const navLinks = [
  { label: 'Discover', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'Homes', to: '/homes' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

function BrandLogo({ onHomes }) {
  return (
    <span className="relative flex h-7 items-center overflow-visible">
      <span
        aria-hidden={!onHomes}
        className={`font-logo text-2xl leading-none text-ink transition-all duration-700 ease-out ${
          onHomes ? 'scale-75 opacity-0 -translate-x-3' : 'scale-100 opacity-100 translate-x-0'
        }`}
      >
        {siteConfig.name}
      </span>
      <span
        aria-hidden={onHomes}
        className={`absolute left-0 flex items-center gap-1.5 font-logo text-2xl leading-none text-ink transition-all duration-700 ease-out ${
          onHomes ? 'scale-100 opacity-100 translate-x-0 delay-150' : 'scale-75 opacity-0 -translate-x-3 delay-0'
        }`}
      >
        {siteConfig.name}
        <span className="inline-flex items-center rounded-lg bg-ink px-2 py-0.5 text-[13px] font-bold tracking-wide text-white">
          HOMES
        </span>
      </span>
    </span>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const onHomes = location.pathname.startsWith('/homes');

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-12 bg-white/70 backdrop-blur-xl border-b border-black/5">
      <div className="mx-auto flex h-12 max-w-site items-center justify-between px-5">
        <Link
          to="/"
          onClick={(e) => onHomes && e.preventDefault()}
          className="transition-opacity hover:opacity-70"
          aria-label={`${siteConfig.name} home`}
        >
          <BrandLogo onHomes={onHomes} />
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {navLinks.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `rounded-full px-3 py-1 text-[13px] font-semibold tracking-wide transition-colors ${
                  isActive
                    ? 'text-ink bg-black/5'
                    : 'text-ink/85 hover:text-ink hover:bg-black/5'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <button
          className="flex h-9 w-9 items-center justify-center text-ink sm:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className="sm:hidden">
          <div className="absolute inset-x-0 top-12 bg-white/95 backdrop-blur-xl border-b border-black/5 px-5 py-4">
            <nav className="flex flex-col gap-1">
              {navLinks.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  className="rounded-lg px-2 py-3 text-base font-semibold text-ink/90 active:bg-black/5"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
