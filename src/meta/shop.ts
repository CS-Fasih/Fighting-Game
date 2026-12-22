import { Capacitor } from '@capacitor/core';
import { ROSTER } from '../sim/roster';
import { commit, save } from './save';
import { giveFighter, giveSkin } from './economy';

/** Products. Create the same ids in the Play Console (Monetize > In-app products). Prices shown in the app come from Google. */
export interface Product { id: string; name: string; text: string; price: string; once: boolean; give: () => void; tag?: string; }
export const PRODUCTS: Product[] = [
  { id: 'starter_kit', name: 'First Night Kit', text: 'TERMINUS, her Late Shift outfit and 1,500 tips', price: '$1.99', once: true, tag: 'ONE TIME', give: () => { giveFighter('terminus'); giveSkin('terminus', 1); save().tips += 1500; } },
  { id: 'night_pass_1', name: 'Night Pass, Season 1', text: '30 extra rewards: outfits, two fighters and 7,700 tips', price: '$4.99', once: true, give: () => { save().pass.premium = true; } },
  { id: 'full_crew', name: 'Full Crew', text: 'Every fighter in the game, for good', price: '$7.99', once: true, tag: 'BEST VALUE', give: () => { for (const d of ROSTER) giveFighter(d.id); } },
  { id: 'no_ads', name: 'Quiet Night', text: 'No more ads between fights. Bonus videos stay optional.', price: '$2.99', once: true, give: () => { save().noAds = true; } },
  { id: 'tips_small', name: 'Tip Jar', text: '1,500 tips', price: '$0.99', once: false, give: () => { save().tips += 1500; } },
  { id: 'tips_medium', name: 'Big Tip', text: '5,000 tips', price: '$2.99', once: false, give: () => { save().tips += 5000; } },
  { id: 'tips_large', name: 'Payday', text: '12,000 tips', price: '$5.99', once: false, give: () => { save().tips += 12000; } },
];
export const product = (id: string) => PRODUCTS.find((p) => p.id === id);
export const owned = (id: string) => save().bought.includes(id);
export const storeReady = () => ready;
let ready = false; const prices = new Map<string, string>(); export const priceOf = (p: Product) => prices.get(p.id) ?? p.price;

/** hand out a purchase exactly once, however often Google tells us about it */
function deliver(p: Product, token: string) { const s = save(); if (p.once ? s.bought.includes(p.id) : s.receipts.includes(token)) return; if (p.once) s.bought.push(p.id); else { s.receipts.push(token); s.receipts = s.receipts.slice(-60); } p.give(); commit(); }

type Tx = { productIdentifier: string; purchaseToken?: string; transactionId: string; purchaseState?: string; isAcknowledged?: boolean };
const paid = (t: Tx) => t.purchaseState === undefined || t.purchaseState === '1' || /purchased/i.test(t.purchaseState);
async function settle(t: Tx) {
  const { NativePurchases } = await import('@capgo/native-purchases'); const p = product(t.productIdentifier); if (!p || !paid(t)) return; const token = t.purchaseToken ?? t.transactionId; deliver(p, token);
  // tips can be bought again once Google knows they were used up; everything else only needs a confirmation
  if (t.purchaseToken) try { if (!p.once) await NativePurchases.consumePurchase({ purchaseToken: t.purchaseToken }); else if (!t.isAcknowledged) await NativePurchases.acknowledgePurchase({ purchaseToken: t.purchaseToken }); } catch { /* tried again at the next start */ }
}

export async function startShop() {
  if (!Capacitor.isNativePlatform()) return; try {
    const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases'); if (!(await NativePurchases.isBillingSupported()).isBillingSupported) return;
    await NativePurchases.addListener('transactionUpdated', (t) => void settle(t as Tx)); const r = await NativePurchases.getProducts({ productIdentifiers: PRODUCTS.map((p) => p.id), productType: PURCHASE_TYPE.INAPP }); for (const p of r.products) prices.set(p.identifier, p.priceString); ready = r.products.length > 0; await restore();
  } catch { /* no Play Store on this device */ }
}
/** anything bought earlier, on this or another phone, comes back */
export async function restore(): Promise<number> { if (!Capacitor.isNativePlatform()) return 0; const before = save().bought.length; try { const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases'); const r = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP }); for (const t of r.purchases) await settle(t as Tx); } catch { /* offline */ } return save().bought.length - before; }
export async function buy(p: Product): Promise<'ok' | 'cancelled' | 'pending' | 'unavailable'> {
  if (!ready) return 'unavailable'; try { const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases'); const t = (await NativePurchases.purchaseProduct({ productIdentifier: p.id, productType: PURCHASE_TYPE.INAPP, quantity: 1, isConsumable: false, autoAcknowledgePurchases: false })) as Tx; if (!paid(t)) return 'pending'; await settle(t); return 'ok'; }
  catch (e: any) { const c = String(e?.code ?? e?.message ?? ''); if (/PENDING/i.test(c)) return 'pending'; if (/OWNED/i.test(c)) { await restore(); return 'ok'; } return /CANCEL/i.test(c) ? 'cancelled' : 'unavailable'; }
}
