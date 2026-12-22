import { Capacitor } from '@capacitor/core';
import { commit, save } from './save';

// Ads through Google AdMob, only in the Android app.
// The ids below are Google's public TEST ids. Replace them with your own before release (see docs/PUBLISHING.md);
// set VITE_ADMOB_REWARDED and VITE_ADMOB_INTERSTITIAL when building, and the app id in android/app/src/main/res/values/strings.xml.
const REWARDED = import.meta.env.VITE_ADMOB_REWARDED ?? 'ca-app-pub-3940256099942544/5224354917';
const BETWEEN = import.meta.env.VITE_ADMOB_INTERSTITIAL ?? 'ca-app-pub-3940256099942544/1033173712';
export const ADS_PER_DAY = 6;

let ok = false, loaded = false, between = false, last = 0, fights = 0; export let privacyForm = false;
export const canReward = () => ok && loaded && save().adsToday < ADS_PER_DAY;

export async function startAds() {
  if (!Capacitor.isNativePlatform()) return; try {
    const { AdMob } = await import('@capacitor-community/admob'); await AdMob.initialize({});
    // ask for consent where the law requires it (Europe, UK, parts of the US) before any ad is requested
    let info = await AdMob.requestConsentInfo(); if (!info.canRequestAds && info.isConsentFormAvailable) info = await AdMob.showConsentForm(); privacyForm = String(info.privacyOptionsRequirementStatus) === 'REQUIRED'; if (!info.canRequestAds) return; ok = true; void prepare(); void prepareBetween();
  } catch { ok = false; }
}
async function prepare() { try { const { AdMob } = await import('@capacitor-community/admob'); await AdMob.prepareRewardVideoAd({ adId: REWARDED }); loaded = true; } catch { loaded = false; window.setTimeout(prepare, 60000); } }
async function prepareBetween() { if (save().noAds) return; try { const { AdMob } = await import('@capacitor-community/admob'); await AdMob.prepareInterstitial({ adId: BETWEEN }); between = true; } catch { between = false; } }

/** plays a video the player asked for; true when it was watched to the end */
export async function reward(): Promise<boolean> {
  if (!canReward()) return false; loaded = false; const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');
  return new Promise((done) => { let won = false, over = false; const hs: { remove(): Promise<void> }[] = []; const end = (v: boolean) => { if (over) return; over = true; for (const h of hs) void h.remove(); if (v) { save().adsToday++; commit(); } last = Date.now(); void prepare(); done(v); };
    void (async () => { hs.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { won = true; })); hs.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => window.setTimeout(() => end(won), 150))); hs.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => end(false))); AdMob.showRewardVideoAd().catch(() => end(false)); })(); });
}
/** a full-screen ad after a fight: never in the first three fights, never more than one every four minutes, never after paying */
export async function betweenFights(): Promise<void> {
  fights++; const s = save(); if (!ok || !between || s.noAds || s.bought.length || s.stats.fights < 4 || fights % 3 || Date.now() - last < 240000) return; between = false; last = Date.now();
  const { AdMob, InterstitialAdPluginEvents } = await import('@capacitor-community/admob'); await new Promise<void>((done) => { let h: { remove(): Promise<void> } | null = null; const end = () => { void h?.remove(); done(); }; void AdMob.addListener(InterstitialAdPluginEvents.Dismissed, end).then((x) => { h = x; AdMob.showInterstitial().catch(end); }); window.setTimeout(end, 90000); }); void prepareBetween();
}
export async function openPrivacyForm() { try { const { AdMob } = await import('@capacitor-community/admob'); await AdMob.showPrivacyOptionsForm(); } catch { /* not needed here */ } }
