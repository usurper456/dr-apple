import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin, Home, MessageCircle, CheckCircle2, XCircle } from 'lucide-react';
import { formatNaira } from '@/lib/properties';
import { siteConfig } from '@/data/siteConfig';
import { usePropertyBySlug } from '@/hooks/usePropertyBySlug';
import { Spinner } from '@/components/Spinner';
import { usePageMeta } from '@/hooks/usePageMeta';

export function PropertyPage() {
  const { slug } = useParams();
  const { property, loading, error } = usePropertyBySlug(slug);
  const [activeImage, setActiveImage] = useState(0);

  usePageMeta(
    property ? `${property.title} — Dr Apple Homes` : 'Property — Dr Apple Homes',
    property ? `${property.title} — ${formatNaira(property.price)} — ${property.location}` : undefined
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center pt-12">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-5 pt-12 text-center">
        <h1 className="text-xl font-semibold text-ink">Property not found</h1>
        <Link to="/homes" className="mt-4 text-[14px] text-accent hover:underline">
          ← Back to Homes
        </Link>
      </div>
    );
  }

  const message = `Hi Dr Apple, I'm interested in the property "${property.title}" at ${property.location} (${formatNaira(property.price)}).`;
  const whatsappUrl = `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(message)}`;

  return (
    <div className="min-h-screen bg-[#faf9f7] pt-12">
      <div className="mx-auto max-w-site px-5 pt-6">
        <Link
          to="/homes"
          className="inline-flex items-center gap-1 text-[13px] text-ink/60 hover:text-ink"
        >
          <ChevronLeft size={15} /> Homes
        </Link>
      </div>

      <div className="mx-auto max-w-site px-5 py-8">
        {/* Gallery */}
        <div className="overflow-hidden rounded-2xl bg-[#f0eeea]">
          <img
            src={property.images[activeImage] ?? property.images[0]}
            alt={property.title}
            className="aspect-[16/9] w-full object-cover"
            loading="eager"
          />
        </div>
        {property.images.length > 1 && (
          <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
            {property.images.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveImage(i)}
                className={`shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                  i === activeImage ? 'border-ink' : 'border-transparent'
                }`}
                aria-label={`View image ${i + 1}`}
              >
                <img src={img} alt="" className="h-16 w-24 object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        {/* Details */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <span className="inline-block rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-ink shadow-sm">
              {property.propertyType}
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
              {property.title}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-[14px] text-ink/60">
              <MapPin size={16} /> {property.location}
            </p>
            <p className="mt-4 text-2xl font-semibold text-ink sm:text-3xl">
              {formatNaira(property.price)}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium">
              {property.available ? (
                <span className="flex items-center gap-1.5 text-green-600">
                  <CheckCircle2 size={15} /> Available
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-red-600">
                  <XCircle size={15} /> Currently unavailable
                </span>
              )}
            </p>

            {property.description && (
              <div className="mt-8">
                <h2 className="text-[13px] font-medium uppercase tracking-wide text-ink/50">
                  About this property
                </h2>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink/75">
                  {property.description}
                </p>
              </div>
            )}
          </div>

          {/* Enquiry card */}
          <div className="lg:col-span-1">
            <div className="rounded-2xl bg-white p-6 shadow-sm lg:sticky lg:top-20">
              <p className="text-[17px] font-semibold text-ink">{formatNaira(property.price)}</p>
              <p className="mt-1 text-[13px] text-ink/55">
                Interested? Chat with us for a viewing.
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
              >
                <MessageCircle size={16} className="opacity-60" />
                Request a viewing
              </a>
              <p className="mt-2 text-center text-[12px] text-ink/45">Continues on WhatsApp</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
