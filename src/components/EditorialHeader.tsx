import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { SUBJECT_INFO } from '../data/monograph';

interface EditorialHeaderProps {
  isDarkSection: boolean;
  onNavigate: (selector: string) => void;
}

const NAV_LINKS = [
  { href: '#story', label: 'Hành trình' },
  { href: '#stole', label: 'Dải băng' },
  { href: '#gallery', label: 'Bộ ảnh' },
  { href: '#finale', label: 'Chúc mừng' },
];

export function EditorialHeader({ isDarkSection, onNavigate }: EditorialHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(href);
  };

  return (
    <header
      className={`editorial-header ${scrolled ? 'is-scrolled' : ''} ${
        isDarkSection ? 'is-dark' : ''
      }`}
    >
      <div className="header-inner">
        <a
          href="#hero"
          className="header-brand"
          onClick={(e) => handleLink(e, '#hero')}
          aria-label="Về đầu trang"
        >
          <span className="header-name font-display">{SUBJECT_INFO.fullName}</span>
        </a>

        <nav className="header-nav" aria-label="Điều hướng chính">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="header-link font-mono"
              onClick={(e) => handleLink(e, item.href)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          className="header-menu-btn"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
        </button>
      </div>

      {menuOpen && (
        <div className="header-drawer">
          {NAV_LINKS.map((item, idx) => (
            <a
              key={item.href}
              href={item.href}
              className="header-drawer-link"
              onClick={(e) => handleLink(e, item.href)}
            >
              <span className="font-mono header-drawer-num">0{idx + 1}</span>
              <span className="font-display">{item.label}</span>
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
