import { CirclePlus, Minus, type LucideIcon } from 'lucide-react';
import { useRef } from 'react';
import type { AccessoryId } from '../studio';

type ProductCardProps = {
  id: AccessoryId;
  label: string;
  icon?: LucideIcon;
  installed: boolean;
  available: boolean;
  open: () => void;
  setInstalled: (enabled: boolean) => void;
};

export function ProductCard({ id, label, icon: Icon, installed, available, open, setInstalled }: ProductCardProps) {
  const card = useRef<HTMLButtonElement>(null);
  return <div className="product-card" data-installed={installed || undefined}>
    <button type="button" ref={card} aria-label={installed ? label + ', installed' : undefined}
      onClick={() => {
        open();
        if (!installed && available) setInstalled(true);
      }}>
      {Icon ? <div className="product-illustration"><Icon aria-hidden="true" /></div> : <img alt="" src={'/products/' + id + '.webp'} />}
      {label}
      {!installed && (available ? <CirclePlus aria-label="Add" className="plus" /> : <small>Unavailable</small>)}
    </button>
    {installed && <button type="button" className="quick-remove" aria-label={'Remove ' + label} title={'Remove ' + label}
      onClick={() => {
        // Keep keyboard focus in the grid when the remove button disappears.
        card.current?.focus({ preventScroll: true });
        setInstalled(false);
      }}>
      <Minus aria-hidden="true" />
    </button>}
  </div>;
}
