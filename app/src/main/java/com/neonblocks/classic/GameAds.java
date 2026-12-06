package com.neonblocks.classic;

import android.app.Activity;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.os.Bundle;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.util.function.BiConsumer;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AgeRestrictedTreatment;
import com.google.ads.mediation.admob.AdMobAdapter;

/** Post-game interstitials; debug always uses Google's demo unit. */
final class GameAds {
    private final Activity activity;
    private InterstitialAd ready;
    private long loadedAt;
    private boolean showing, destroyed, loading, eligible;
    private boolean ageSelected, adult, initialized, consentBusy, consentChecked;
    private int generation;
    private final ConsentInformation consent;
    private final BiConsumer<Boolean, Boolean> state;

    GameAds(Activity activity, BiConsumer<Boolean, Boolean> state) {
        this.activity = activity;
        this.state = state;
        consent = UserMessagingPlatform.getConsentInformation(activity);
    }

    private boolean allowed() {
        return ageSelected && consentChecked && !consentBusy && consent.canRequestAds();
    }

    private void initialize() {
        if (!allowed() || initialized || destroyed) return;
        initialized = true;
        new Thread(() -> MobileAds.initialize(activity, status -> activity.runOnUiThread(this::load))).start();
    }

    private void load() {
        if (!allowed() || destroyed || loading || ready != null) return;
        final int requestGeneration = generation;
        loading = true;
        // Contextual/non-personalized ads for every audience; age treatment below
        // independently restricts processing for children and unknown ages.
        Bundle extras = new Bundle();
        extras.putString("npa", "1");
        InterstitialAd.load(activity, BuildConfig.INTERSTITIAL_AD_UNIT_ID,
            new AdRequest.Builder().addNetworkExtrasBundle(AdMobAdapter.class, extras).build(), new InterstitialAdLoadCallback() {
                @Override public void onAdLoaded(InterstitialAd ad) {
                    if (requestGeneration != generation) return;
                    loading = false;
                    if (!destroyed && requestGeneration == generation && allowed()) { ready = ad; loadedAt = SystemClock.elapsedRealtime(); }
                }
                @Override public void onAdFailedToLoad(LoadAdError error) {
                    if (requestGeneration == generation) loading = false;
                }
            });
    }

    void message(String event) {
        if (destroyed) return;
        if ("age:restricted".equals(event) || "age:adult".equals(event)) {
            boolean nextAdult = "age:adult".equals(event);
            // The one-time neutral age choice is immutable in this Activity.
            // Reject repeated/conflicting bridge messages rather than downgrade
            // the protections of an already initialized child session.
            if (ageSelected) return;
            ageSelected = true; adult = nextAdult;
            MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
                .setAgeRestrictedTreatment(adult ? AgeRestrictedTreatment.UNSPECIFIED : AgeRestrictedTreatment.CHILD)
                .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G).build());
            requestConsent();
            return;
        }
        if ("privacy".equals(event)) {
            if (!adult || consentBusy || consent.getPrivacyOptionsRequirementStatus() != ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED) return;
            ready = null; final int attempt = ++generation; loading = false; eligible = false; consentBusy = true;
            UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> {
                if (!destroyed && generation == attempt) finishConsent(error != null);
            });
            return;
        }
        if ("started".equals(event)) { eligible = true; load(); return; }
        if ("menu".equals(event)) { eligible = false; return; }
        if (!"gameOver".equals(event) || !eligible) return;
        eligible = false;
        if (!allowed() || activity.isFinishing() || !activity.hasWindowFocus() || showing) return;
        InterstitialAd ad = ready;
        ready = null;
        if (ad == null || SystemClock.elapsedRealtime() - loadedAt >= 3600000L) { load(); return; }
        showing = true;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdDismissedFullScreenContent() { showing = false; load(); }
            @Override public void onAdFailedToShowFullScreenContent(AdError error) { showing = false; load(); }
        });
        ad.show(activity);
    }

    private void requestConsent() {
        consentBusy = true;
        final int attempt = ++generation;
        // A network/configuration problem must never prevent offline play.
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (!destroyed && consentBusy && generation == attempt) {
                generation++; consentBusy = false; consentChecked = false;
                state.accept(false, true);
            }
        }, 20000);
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder()
            .setTagForUnderAgeOfConsent(!adult).build(), () -> {
            if (destroyed || generation != attempt) return;
            // UMP must not ask children/unknown ages for adult advertising consent.
            if (!adult) { finishConsent(false); return; }
            if (!activity.hasWindowFocus()) { finishConsent(true); return; }
            // Invalidate the network timeout before a person interacts with the form.
            final int formAttempt = ++generation;
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
                if (!destroyed && generation == formAttempt) finishConsent(error != null);
            });
        }, error -> { if (!destroyed && generation == attempt) finishConsent(true); });
    }

    private void finishConsent(boolean error) {
        if (destroyed) return;
        consentBusy = false;
        // Fail closed on errors, even with cached consent.
        consentChecked = !error;
        state.accept(adult && consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED, error);
        initialize();
        if (initialized) load();
    }

    boolean isShowing() { return showing || consentBusy; }
    void destroy() { destroyed = true; generation++; ready = null; eligible = false; }
}