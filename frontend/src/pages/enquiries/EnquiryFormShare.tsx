import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, MessageCircle, Printer } from 'lucide-react';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Sheet } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

/** QR + link to the public enquiry form, to print at the gate or share on WhatsApp/Instagram. */
export function EnquiryFormShare({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { user, activeBranch } = useAuth();
  const slug = user?.gym?.slug;
  const code = activeBranch?.code;
  const url = slug && code ? `${window.location.origin}/enquiry/${slug}/${encodeURIComponent(code)}` : '';
  const gymName = user?.gym?.name ?? '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('enq.link_copied', 'Link copied'));
    } catch {
      toast.error(url);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('enq.form_title', 'Enquiry form')}
      subtitle={t('enq.form_hint', 'People scan this, fill name and phone. It shows up here.')}
    >
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .ak-print-poster, .ak-print-poster * { visibility: visible !important; }
        .ak-print-poster { position: fixed !important; inset: 0 !important; display: flex !important; flex-direction: column; align-items: center; justify-content: center; background: #fff !important; color: #000 !important; }
      }`}</style>
      {!url ? (
        <p className="ak-small text-ak-muted">
          {t('enq.form_no_branch', 'This branch has no code yet. Add a branch code in Branches first.')}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="ak-print-poster flex flex-col items-center gap-3 rounded-2xl border border-ak-line bg-white p-5 text-center">
            <p className="text-xl font-bold text-black">{gymName}</p>
            <QRCodeSVG value={url} size={200} />
            <p className="text-base font-semibold text-black">{t('enq.poster_line', 'Scan to ask about joining')}</p>
          </div>
          <p className="ak-tiny text-ak-muted break-all text-center">{url}</p>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={copy}>
              <Copy size={16} aria-hidden="true" /> {t('enq.copy', 'Copy')}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                window.open(
                  `https://wa.me/?text=${encodeURIComponent(`${gymName}: ${t('enq.share_text', 'Ask about joining here')} ${url}`)}`,
                  '_blank',
                  'noopener,noreferrer',
                )
              }
            >
              <MessageCircle size={16} aria-hidden="true" /> WhatsApp
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer size={16} aria-hidden="true" /> {t('shop.print', 'Print')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
