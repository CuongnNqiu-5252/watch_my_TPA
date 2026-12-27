import { ArrowUp } from 'lucide-react';
import { SUBJECT_INFO } from '../data/monograph';

interface EditorialFooterProps {
  onBackToTop: () => void;
}

export function EditorialFooter({ onBackToTop }: EditorialFooterProps) {
  return (
    <footer className="editorial-footer">
      <div className="container">
        <div className="hairline-rule hairline-rule--dark" />

        <div className="footer-row">
          <p className="font-mono footer-single-meta">
            {SUBJECT_INFO.fullName} · 2026
          </p>

          <button
            type="button"
            className="footer-top-btn"
            onClick={onBackToTop}
            aria-label="Lên đầu trang"
            title="Lên đầu trang"
          >
            <span className="footer-top-circle">
              <ArrowUp size={14} strokeWidth={1.6} />
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}
