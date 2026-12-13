import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight, Home } from 'lucide-react';
import { useProperties } from '@/hooks/useProperties';
import { formatNaira } from '@/lib/properties';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Reveal } from '@/components/Reveal';
import { Spinner } from '@/components/Spinner';

export function HomesPage() {
  usePageMeta(
    'Dr Apple Homes — Property in Nigeria',
    'Browse houses, apartments, duplexes and penthouses from Dr Apple Homes. Find a home that fits.'
  );

  const { properties, loading, error } = useProperties();
  const [type, setType] = useState('all');

  const types = useMemo(
    () => [...new Set(properties.map((p) => p.propertyType))],
    [properties]
  );

  const filtered = type === 'all'
    ? properties
    : properties.filter((p) => p.propertyType === type);

  return (
    <div className="min-h-screen bg-[#faf9f7] pt-12">
      {/* Homes hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-site px-5 pb-12 pt-14 sm:pb-16 sm:pt-20">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
              <Home size={22} />
            </span>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink/45">
                Dr Apple Homes
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
                Find a home that fits.
              </h1>
            </div>
          </div>
        </div>
      </section>

      {/* Type filter */}
      <div className="sticky top-12 z-30 border-y border-black/5 bg-[#faf9f7]/90 backdrop-blur-md">
        <div className="mx-auto max-w-site px-5">
          <div className="no-scrollbar flex gap-2 overflow-x-auto py-3">
            <Chip label="All" active={type === 'all'} onClick={() => setType('all')} />
            {types.map((t) => (
              <Chip key={t} label={t} active={type === t} onClick={() => setType(t)} />
            ))}
            </div>
        </div>
      </div>

      <div className="mx-auto max-w-site px-5 py-10">
        {loading ? (
          <div className="flex justify-center py-24"><Spinner className="h-7 w-7" /></div>
        ) : error ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-[14px] text-ink/60">
              We couldn't load the listings right now. Please try again in a moment.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-[14px] text-ink/60">No homes listed for this type yet.</p>
            <button
              onClick={() => setType('all')}
              className="mt-4 text-[13px] text-accent hover:underline"
            >
              Show all
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p, i) => (
              <Reveal key={p.id} delay={(i % 6) * 50}>
                <PropertyCard property={p} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PropertyCard({ property }) {
  return (
    <Link
      to={`/homes/${property.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#f0eeea]">
        {property.images[0] ? (
          <img
            src={property.images[0]}
            alt={property.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-ink/20">
            <Home size={40} />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-ink shadow-sm">
          {property.propertyType}
        </span>
        {!property.available && (
          <span className="absolute right-3 top-3 rounded-full bg-red-600 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
            Unavailable
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-[16px] font-semibold text-ink">{property.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink/55">
          <MapPin size={14} /> {property.location}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[17px] font-semibold text-ink">{formatNaira(property.price)}</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-ink/15 px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors group-hover:bg-ink group-hover:text-white">
            View details
            <ArrowRight size={13} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function Chip({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] transition-colors ${
        active
          ? 'bg-ink text-white'
          : 'bg-white text-ink/70 shadow-sm hover:bg-black/5'
      }`}
    >
      {label}
    </button>
  );
}
