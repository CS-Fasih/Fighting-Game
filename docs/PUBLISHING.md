# Putting FIGHT SHIFT on Google Play

Work through this from top to bottom. The rules quoted here were checked on 22 December 2026. Google changes them, so trust the Play Console when it says something different.

## What you need first

* A Google Play developer account (one payment of 25 US dollars) at <https://play.google.com/console>. Google checks your identity.
* If it is a personal account made after 13 November 2023: **at least 12 people who test the game for 14 days in a row** before Google lets you publish to everyone ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)). Ask friends early. This is the step that takes longest.
* An AdMob account at <https://admob.google.com> if you want ads.
* Android Studio, or just Node 24, a JDK 21 and the Android SDK.

The project already meets the technical rules: it targets Android 17 (API 37), and Google asks new games for [at least API 36](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en). It uses Play Billing Library 9.1, and Google asks for [at least version 8](https://developer.android.com/google/play/billing/deprecation-faq.html). It runs on Android 8 and newer.

## 1. Decide the package name

It is `com.halogencity.fightshift` now. **After the first upload it can never change.** To use another one, change it in `capacitor.config.ts`, in `android/app/build.gradle` (two places), in `android/app/src/main/res/values/strings.xml` and in the first line and folder of `MainActivity.java`.

## 2. Switch on online play

Follow [ONLINE.md](ONLINE.md). The server also gives you the privacy page that Google asks for: `https://YOUR-SERVER/privacy`.

## 3. Ads

In AdMob add an Android app, then create one **Rewarded** and one **Interstitial** ad unit.

* App id (it has a `~`): put it into `android/app/src/main/res/values/strings.xml`, `admob_app_id`.
* The two ad unit ids (they have a `/`): put them into `.env.production.local`:

```
VITE_ADMOB_REWARDED=ca-app-pub-.../...
VITE_ADMOB_INTERSTITIAL=ca-app-pub-.../...
```

Until you do this the app shows Google's test ads, which earn nothing. Never tap your own real ads; Google closes accounts for that.

In AdMob, open Privacy and messaging and create the European consent message. The app shows it by itself where the law requires it.

## 4. Make your signing key

Run this once, in the `android` folder. Choose your own password.

```bash
keytool -genkeypair -v -keystore upload-key.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Copy `android/key.properties.example` to `android/key.properties` and fill in the passwords. Keep a copy of the key file and the password somewhere safe. Both files are ignored by git on purpose: never put them in the repository.

## 5. Build the file for Google

```bash
npm install
```

```bash
npm run android:sync
```

```bash
cd android && ./gradlew bundleRelease
```

The result is `android/app/build/outputs/bundle/release/app-release.aab`. For every later upload raise `versionCode` by one in `android/app/build.gradle`.

## 6. Create the game in the Play Console

Create app: name FIGHT SHIFT, type Game, Free. Then use the files in `store/`:

| Play Console asks for | Use |
|---|---|
| Short and full description | `store/listing.md` |
| App icon 512 x 512 | `store/graphics/icon-512.png` |
| Feature graphic 1024 x 500 | `store/graphics/feature-1024x500.png` |
| Phone screenshots | `store/screenshots/` |
| Video (optional, but it sells) | `store/trailer.mp4`: upload it to YouTube as public or unlisted, without ads, and paste the link |
| Privacy policy address | `https://YOUR-SERVER/privacy` |
| Data safety, content rating, target age | the answers in `store/listing.md` |

## 7. Products

Monetize, Products, In-app products. The ids must match exactly. You choose the prices; the app shows whatever Google reports in the player's own currency.

| Product id | Name | Suggested price |
|---|---|---|
| `starter_kit` | First Night Kit | 1.99 |
| `night_pass_1` | Night Pass Plus | 4.99 |
| `full_crew` | Full Crew | 7.99 |
| `no_ads` | Quiet Night | 2.99 |
| `tips_small` | Tip Jar, 1,500 tips | 0.99 |
| `tips_medium` | Big Tip, 5,000 tips | 2.99 |
| `tips_large` | Payday, 12,000 tips | 5.99 |

Products only work after you have uploaded a build to a test track and activated them. Add your own Google account under Settings, License testing, to buy without paying.

## 8. Test, then publish

1. Upload the `.aab` to **Internal testing** and install it from the link Google gives you. Check a purchase, a rewarded ad and an online fight on a real phone.
2. Move it to **Closed testing**, invite your 12 or more testers and keep it running for 14 days. Fix what they find.
3. Apply for production access. Google asks what you learned from the test, so keep notes.
4. Release to a few countries first, then to all.

## Before you press publish

* Search the trademark registers of the countries you care about for FIGHT SHIFT, or ask a lawyer to. On 22 December 2026 I found no game with this exact name on Google Play, the App Store or Steam and no hit in WIPO's database, but that was a quick look, not a legal check. The domain fightshift.com belongs to somebody else.
* The characters were drawn with FLUX.2 klein (Apache 2.0) and sculpted with TRELLIS.2 (MIT), the voices were spoken by Kokoro (Apache 2.0). All of that may be sold. In many countries purely machine-made pictures and models have weak copyright protection of their own. If the game takes off, consider paying a 3D artist to rework the main characters; every fighter is a separate folder in `public/assets/models`, so they can be replaced one by one.
* Many moves are recordings from the CMU motion capture library. It may be used in products that are sold, but the recordings themselves must not be resold. The game names the library in its credits, please leave that in.
* Selling digital items makes you a trader in the EU. The Play Console will ask for an address and phone number and shows them publicly.

## Keeping the money honest

* Nothing for sale makes a fighter stronger, there are no loot boxes and nothing expires. This keeps the content rating simple and the reviews friendly.
* Progress is stored on the player's phone. Someone who changes the files on their own phone can give themselves tips. That is a normal trade-off for a small game without accounts. If it ever matters, check purchases on the server with Google's `purchases.products.get`.
