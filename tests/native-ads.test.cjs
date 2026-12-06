// Runs the production GameAds controller against deterministic Android/SDK doubles.
// No network, Android device, or real advertising requests are involved.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const sources={
'android/app/Activity.java':`package android.app; public class Activity { public boolean focus=true; public boolean isFinishing(){return false;} public boolean hasWindowFocus(){return focus;} public void runOnUiThread(Runnable r){r.run();} }`,
'android/os/SystemClock.java':`package android.os; public class SystemClock {public static long now; public static long elapsedRealtime(){return now;}}`,
'android/os/Looper.java':`package android.os; public class Looper {public static Looper getMainLooper(){return new Looper();}}`,
'android/os/Handler.java':`package android.os; public class Handler {public static Runnable timeout; public Handler(Looper l){} public void postDelayed(Runnable r,long ms){timeout=r;}}`,
'android/os/Bundle.java':`package android.os; public class Bundle {public String npa; public void putString(String k,String v){npa=v;}}`,
'com/google/android/ump/ConsentInformation.java':`package com.google.android.ump; public class ConsentInformation { public enum PrivacyOptionsRequirementStatus{REQUIRED,NOT_REQUIRED} public boolean allowed=true; public Runnable success; public java.util.function.Consumer<Object> failure; public ConsentRequestParameters params; public boolean canRequestAds(){return allowed;} public PrivacyOptionsRequirementStatus getPrivacyOptionsRequirementStatus(){return PrivacyOptionsRequirementStatus.REQUIRED;} public void requestConsentInfoUpdate(android.app.Activity a,ConsentRequestParameters p,Runnable s,java.util.function.Consumer<Object> f){params=p;success=s;failure=f;} }`,
'com/google/android/ump/ConsentRequestParameters.java':`package com.google.android.ump; public class ConsentRequestParameters { public boolean under; public static class Builder {boolean under; public Builder setTagForUnderAgeOfConsent(boolean v){under=v;return this;} public ConsentRequestParameters build(){ConsentRequestParameters p=new ConsentRequestParameters();p.under=under;return p;}} }`,
'com/google/android/ump/UserMessagingPlatform.java':`package com.google.android.ump; public class UserMessagingPlatform {public static ConsentInformation info=new ConsentInformation(); public static int forms; public static java.util.function.Consumer<Object> form; public static ConsentInformation getConsentInformation(android.app.Activity a){return info;} public static void loadAndShowConsentFormIfRequired(android.app.Activity a,java.util.function.Consumer<Object> f){forms++;form=f;} public static void showPrivacyOptionsForm(android.app.Activity a,java.util.function.Consumer<Object> f){forms++;form=f;}}`,
'com/google/android/gms/ads/AgeRestrictedTreatment.java':`package com.google.android.gms.ads; public enum AgeRestrictedTreatment {CHILD,UNSPECIFIED}`,
'com/google/android/gms/ads/RequestConfiguration.java':`package com.google.android.gms.ads; public class RequestConfiguration {public static final String MAX_AD_CONTENT_RATING_G="G"; public AgeRestrictedTreatment age; public String rating; public static class Builder {RequestConfiguration c=new RequestConfiguration(); public Builder setAgeRestrictedTreatment(AgeRestrictedTreatment a){c.age=a;return this;} public Builder setMaxAdContentRating(String r){c.rating=r;return this;} public RequestConfiguration build(){return c;}}}`,
'com/google/android/gms/ads/MobileAds.java':`package com.google.android.gms.ads; public class MobileAds {public static RequestConfiguration config; public static int init; public static void setRequestConfiguration(RequestConfiguration c){config=c;} public static synchronized void initialize(android.app.Activity a,java.util.function.Consumer<Object> cb){init++;cb.accept(null);}}`,
'com/google/ads/mediation/admob/AdMobAdapter.java':`package com.google.ads.mediation.admob; public class AdMobAdapter {}`,
'com/google/android/gms/ads/AdRequest.java':`package com.google.android.gms.ads; public class AdRequest {public String npa; public static class Builder {AdRequest r=new AdRequest();public Builder addNetworkExtrasBundle(Class<?> c,android.os.Bundle b){r.npa=b.npa;return this;} public AdRequest build(){return r;}}}`,
'com/google/android/gms/ads/AdError.java':`package com.google.android.gms.ads; public class AdError {}`,
'com/google/android/gms/ads/LoadAdError.java':`package com.google.android.gms.ads; public class LoadAdError {}`,
'com/google/android/gms/ads/FullScreenContentCallback.java':`package com.google.android.gms.ads; public class FullScreenContentCallback {public void onAdDismissedFullScreenContent(){} public void onAdFailedToShowFullScreenContent(AdError e){}}`,
'com/google/android/gms/ads/interstitial/InterstitialAdLoadCallback.java':`package com.google.android.gms.ads.interstitial; public class InterstitialAdLoadCallback {public void onAdLoaded(InterstitialAd a){} public void onAdFailedToLoad(com.google.android.gms.ads.LoadAdError e){}}`,
'com/google/android/gms/ads/interstitial/InterstitialAd.java':`package com.google.android.gms.ads.interstitial; public class InterstitialAd {public static volatile InterstitialAdLoadCallback pending; public static int loads,shows; public static String unit; public static com.google.android.gms.ads.AdRequest request; public com.google.android.gms.ads.FullScreenContentCallback callback; public static synchronized void load(android.app.Activity a,String u,com.google.android.gms.ads.AdRequest r,InterstitialAdLoadCallback c){loads++;unit=u;request=r;pending=c;} public void setFullScreenContentCallback(com.google.android.gms.ads.FullScreenContentCallback c){callback=c;} public void show(android.app.Activity a){shows++;}}`,
'com/neonblocks/classic/BuildConfig.java':`package com.neonblocks.classic; public class BuildConfig {public static final String INTERSTITIAL_AD_UNIT_ID="configured-unit";}`,
'com/neonblocks/classic/AdsTest.java':`package com.neonblocks.classic;
import com.google.android.ump.*;import com.google.android.gms.ads.*;import com.google.android.gms.ads.interstitial.*;
public class AdsTest {
 static void check(boolean b,String m){if(!b)throw new AssertionError(m);}
 static void waitLoad() throws Exception {long end=System.currentTimeMillis()+3000;while(InterstitialAd.pending==null&&System.currentTimeMillis()<end)Thread.sleep(5);check(InterstitialAd.pending!=null,"load expected");}
 public static void main(String[] args)throws Exception {
  android.app.Activity activity=new android.app.Activity(); boolean[] state={false,false};GameAds ads=new GameAds(activity,(r,e)->{state[0]=r;state[1]=e;});
  check(MobileAds.init==0,"no initialization before age/consent");ads.message("started");ads.message("gameOver");check(InterstitialAd.loads==0,"no request before age");
  boolean adult=args[0].equals("adult");ads.message(adult?"age:adult":"age:restricted");
  check(UserMessagingPlatform.info.params.under==!adult,"UMP underage flag");check(MobileAds.config.age==(adult?AgeRestrictedTreatment.UNSPECIFIED:AgeRestrictedTreatment.CHILD),"age treatment before initialization");check(MobileAds.config.rating.equals("G"),"G rating");check(MobileAds.init==0,"must wait for UMP");
  if(args[0].equals("timeout")){Runnable late=UserMessagingPlatform.info.success;android.os.Handler.timeout.run();late.run();check(state[1],"timeout reported");check(MobileAds.init==0,"late callback cannot enable ads");System.out.println("timeout passed");return;}
  if(args[0].equals("failure")){UserMessagingPlatform.info.failure.accept(new Object());check(state[1],"failure reported");check(MobileAds.init==0,"error fails closed");System.out.println("failure passed");return;}
  if(args[0].equals("denied"))UserMessagingPlatform.info.allowed=false;
  UserMessagingPlatform.info.success.run();
  if(adult){check(UserMessagingPlatform.forms==1,"adult form checked");android.os.Handler.timeout.run();UserMessagingPlatform.form.accept(null);}else check(UserMessagingPlatform.forms==0,"never show adult form to child/unknown");
  if(args[0].equals("denied")){check(MobileAds.init==0,"canRequestAds false blocks requests");System.out.println("denied passed");return;}
  waitLoad();check(InterstitialAd.unit.equals(BuildConfig.INTERSTITIAL_AD_UNIT_ID),"configured unit");check(InterstitialAd.request.npa.equals("1"),"NPA requested");
  ads.message(adult?"age:restricted":"age:adult");check(UserMessagingPlatform.info.params.under==!adult,"cannot downgrade age via repeated message");
  InterstitialAd ad=new InterstitialAd();InterstitialAd.pending.onAdLoaded(ad);ads.message("menu");ads.message("gameOver");check(InterstitialAd.shows==0,"menu cannot show ad");
  ads.message("started");ads.message("gameOver");ads.message("gameOver");check(InterstitialAd.shows==1,"exactly once after game over");ad.callback.onAdDismissedFullScreenContent();
  InterstitialAdLoadCallback next=InterstitialAd.pending;ads.message("started");ads.message("gameOver");check(InterstitialAd.shows==1,"not ready skips ad");next.onAdLoaded(new InterstitialAd());check(InterstitialAd.shows==1,"late load never auto-shows");
  ads.message("started");activity.focus=false;ads.message("gameOver");activity.focus=true;ads.message("gameOver");check(InterstitialAd.shows==1,"background/return never shows");
  ads.message("started");android.os.SystemClock.now=3600001L;ads.message("gameOver");check(InterstitialAd.shows==1,"expired ad skipped");
  ads.destroy();InterstitialAd.pending.onAdLoaded(new InterstitialAd());ads.message("started");ads.message("gameOver");check(InterstitialAd.shows==1,"destroyed controller never shows");System.out.println(args[0]+" passed");
 }
}`};
test('native ad privacy, lifecycle and failure paths',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'neon-ads-'));
 try{
  for(const [file,body]of Object.entries(sources)){const p=path.join(dir,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body);}
  fs.copyFileSync(path.join(__dirname,'../app/src/main/java/com/neonblocks/classic/GameAds.java'),path.join(dir,'com/neonblocks/classic/GameAds.java'));
  const bin=process.env.JAVA_HOME?path.join(process.env.JAVA_HOME,'bin'):'';
  const run=(tool,args)=>{const r=cp.spawnSync(bin?path.join(bin,tool):tool,args,{encoding:'utf8'});assert.equal(r.status,0,r.error?.message||r.stdout+r.stderr);return r.stdout;};
  run('javac',['-encoding','UTF-8','-d',path.join(dir,'classes'),...Object.keys(sources).map(f=>path.join(dir,f)),path.join(dir,'com/neonblocks/classic/GameAds.java')]);
  for(const mode of ['adult','restricted','timeout','failure','denied'])assert.match(run('java',['-cp',path.join(dir,'classes'),'com.neonblocks.classic.AdsTest',mode]),/passed/);
 }finally{
  if(path.dirname(path.resolve(dir))!==path.resolve(os.tmpdir())||!path.basename(dir).startsWith('neon-ads-'))throw Error('Unsafe test cleanup path');
  fs.rmSync(dir,{recursive:true,force:true});
 }
});