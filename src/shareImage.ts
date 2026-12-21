import { findDuck, type DuckId } from './ducks.ts';
import { dayNumber } from './dates.ts';
import { oddsLabel, rarityBar } from './share.ts';

/** Draw a simple result card to a PNG blob. Placeholder art uses the duck's emoji. */
export async function shareImage(id: DuckId, dateKey: string): Promise<Blob | null> {
  const found = findDuck(id);
  if (!found) return null;
  const { category, variant } = found;
  const c = document.createElement('canvas');
  c.width = 900; c.height = 900;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#fff6dc'; g.fillRect(0, 0, 900, 900);
  g.fillStyle = category.tint; g.beginPath(); g.arc(450, 400, 270, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.strokeStyle = '#2b3a67'; g.stroke();

  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '260px serif'; g.fillStyle = '#000'; g.fillText(variant.emoji, 450, 410);

  g.fillStyle = '#2b3a67';
  g.font = '700 44px system-ui, sans-serif'; g.fillText(`Ducky Drop #${dayNumber(dateKey)}`, 450, 90);
  g.font = '700 58px system-ui, sans-serif'; g.fillText(variant.name, 450, 740);
  g.font = '600 38px system-ui, sans-serif'; g.fillText(`${category.name} · ${oddsLabel(category.bp)} of pulls`, 450, 805);
  g.font = '34px serif'; g.fillText(rarityBar(id), 450, 860);

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
