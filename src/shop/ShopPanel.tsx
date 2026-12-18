import { ExternalLink } from 'lucide-react';
import type { Setup } from '../setup';
import { secretlabCart } from './cart';

export function ShopPanel({ setup }: { setup: Setup }) {
  const { items, manual, url } = secretlabCart(setup);
  return (
    <div className="shop-review">
      <p className="secondary">
        Secretlab US ships the desktop and legs in two boxes. Only Secretlab products are included.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <strong>×{item.quantity}</strong>
          </li>
        ))}
      </ul>
      {!!manual.length && (
        <>
          <strong>Select separately</strong>
          {manual.map((item) => (
            <a key={item.name} href={item.url} target="_blank" rel="noreferrer">
              {item.name} ↗
            </a>
          ))}
        </>
      )}
      <p className="secondary">
        Opening this link may replace your current Secretlab cart. Check prices, quantities and availability
        there before checkout.
      </p>
      <a className="button primary" href={url} target="_blank" rel="noreferrer">
        Open Secretlab cart <ExternalLink size={16} />
      </a>
    </div>
  );
}
