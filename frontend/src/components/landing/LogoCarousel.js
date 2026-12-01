import React from 'react';

const ECOSYSTEM_PARTNERS = [
  { src: '/images/logos/trusted/tunemavens.png', alt: 'TuneMavens', link: 'https://tunemavens.com' },
  { src: '/images/logos/trusted/tunestream.png', alt: 'TuneStream', link: 'https://tunestream.co' },
  { src: '/images/logos/trusted/syncmavens.png', alt: 'SyncMavens', link: 'https://syncmavens.com' },
];

function LogoCarousel() {
  return (
    <div className="logo-carousel" data-testid="logo-carousel">
      {ECOSYSTEM_PARTNERS.map((item) => (
        <a
          key={item.alt}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="logo-carousel-item"
          title={`Visit ${item.alt}`}
          aria-label={`Visit ${item.alt} (${item.link})`}
        >
          <img src={item.src} alt={item.alt} />
        </a>
      ))}
    </div>
  );
}

export default LogoCarousel;
