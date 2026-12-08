import { useState } from 'react';
import { X } from 'lucide-react';
import CodeChip from '@/components/home/CodeChip';
import { useLiveCampaign } from '@/hooks/useLiveCampaign';

// Shown when no campaign has a message. Put your current bar text here, or '' to hide the bar.
const FALLBACK = 'Portfolio demo store · payments use Paystack test mode';

const HIDDEN_KEY = 'gbgh-announcement-hidden';

export default function AnnouncementBar() {
  const { data: campaign } = useLiveCampaign();

  // Closing it lasts for this visit only, and only for this campaign. A new campaign shows again.
  const [hiddenId, setHiddenId] = useState<number | null>(() => {
    try {
      return Number(sessionStorage.getItem(HIDDEN_KEY)) || null;
    } catch {
      return null;
    }
  });

  const fromCampaign = Boolean(campaign?.announcement);
  const text = campaign?.announcement || FALLBACK;
  if (!text || (fromCampaign && hiddenId === campaign!.id)) return null;

  const hide = () => {
    setHiddenId(campaign!.id);
    try {
      sessionStorage.setItem(HIDDEN_KEY, String(campaign!.id));
    } catch {
      // storage blocked: it just stays hidden until the page reloads
    }
  };

  return (
    <div className="bg-navy text-ice">
      <div className="container-page flex min-h-10 items-center justify-center gap-3 py-2 text-center text-sm">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          {text}
          {fromCampaign && campaign!.discountCode && <CodeChip code={campaign!.discountCode} />}
        </p>
        {fromCampaign && (
          <button type="button" onClick={hide} aria-label="Hide this message" className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-ice/10">
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}