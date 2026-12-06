# Reklamy a súhlasy – prípravná verzia 1.0.8 (9)

Debug APK používa skutočné App ID pre načítanie vlastnej UMP správy, ale výhradne Google demo interstitial jednotku `ca-app-pub-3940256099942544/1033173712`. Produkčná jednotka `ca-app-pub-5170449946501129/5027170706` zostáva nepoužitá. Release neinicializuje MobileAds ani neposiela reklamné požiadavky. UMP je integrované aj v release pre kontrolu súhlasov dospelých.

Prvé spustenie: bez predvolenej voľby sa vyberá menej ako 6, 6–12, 13–17, 18+ alebo neuvedenie veku. Ukladá sa iba veková skupina do miestneho localStorage. Výber nie je súhlasom s reklamou. Rebríček a dobrovoľné zapojenie sú dostupné rovnako všetkým vekovým skupinám vrátane neuvedeného veku. Vek sa do rebríčka neodosiela. Mladším ako 18 rokov a pri neznámom veku zostávajú v prípravnej verzii reklamy vypnuté; nejde o definitívne rozhodnutie o monetizácii detského publika. Staré serverové údaje sa nemažú. Vek možno v tejto verzii opraviť vymazaním dát aplikácie, čo vymaže aj miestny postup; používateľský postup opravy veku zostáva na dopracovanie.

Dospelí: UMP 4.0.0 kontroluje stav pri každom spustení aplikácie, zobrazí požadovaný formulár a v menu Súkromie sprístupní Nastavenia reklám, ak to UMP vyžaduje. Pred inicializáciou reklamného SDK, načítaním aj zobrazením demo reklamy sa kontroluje `canRequestAds()`. Chyba konfigurácie/siete vypne reklamy pre dané spustenie aj pri starom súhlase. Čakanie na aktualizáciu stavu má limit 20 sekúnd; neskorá odpoveď už nezobrazí formulár. Rozhodovanie v otvorenom formulári nemá časový limit.

Reklama sa skúsi zobraziť iba pri skončení hry, ak je už načítaná. Nenačítaná reklama hru nezdrží a nezobrazí sa dodatočne. Návrat do menu príležitosť ruší. Nie sú bannery ani reklamy počas hrania alebo po pauze. Demo požiadavky naďalej používajú konzervatívne child-directed/under-age nastavenia, hodnotenie G a odstránené oprávnenie AD_ID.

## Dokončenie v AdMob

1. V aplikácii s App ID `ca-app-pub-5170449946501129~5808935188` otvoriť Privacy & messaging a pripraviť príslušné regionálne správy podľa výslednej prevádzky.
2. Doplniť finálnu verejnú URL zásad súkromia, príjemcov a voľby podľa skutočného používania. Súhlas nesmie byť podmienkou hrania.
3. Po zverejnení správy reštartovať testovaciu aplikáciu a overiť formulár, odmietnutie, zmenu volieb a hranie bez internetu. Demo reklama nemusí byť dostupná, kým UMP konfigurácia nie je pripravená.
4. Pre testovanie regiónov použiť oficiálne testovacie zariadenie UMP; v zdrojovom kóde nie je vynútená geografia ani vymyslený identifikátor zariadenia.

Pred ostrými reklamami zostáva overenie na zariadení, finálne zásady, aktivácia a overenie vymazania identity a skóre, zverejnenie potvrdených retenčných pravidiel, Families/Data safety a rozhodnutie o detskom rebríčku/reklamách. Aktivácia produkčnej jednotky musí byť samostatná zmena. Existujúce skóre sa bez súhlasu nevymaže.

Oficiálny postup UMP: https://developers.google.com/admob/android/privacy.
Verejné zásady pre AdMob: https://mhmarekholly-hub.github.io/Neon-Blocks-Classic/privacy/ (HTTPS, overené bez prihlásenia 11. 11. 2026).
# Aktuálna príprava 1.0.9 (10) — 6. 12. 2026

Tento stav nahrádza staršie poznámky o vypnutých reklamách nižšie. Majiteľ schválil reklamu po skončení hry pre všetky vekové skupiny. Release používa jednotku `ca-app-pub-5170449946501129/5027170706`, debug vždy Google demo. Nežiadať používateľa, aby klikal na produkčné reklamy pri skúške.

- Pred voľbou veku žiadna inicializácia reklám. Všetci do 18 rokov a neuvedený vek: `AgeRestrictedTreatment.CHILD`, UMP under-age flag, žiadny dospelý formulár. Dospelí: UMP formulár podľa potreby. Bez úspešnej kontroly a `canRequestAds()` žiadna reklama.
- Všetky požiadavky: hodnotenie G, `npa=1`, AD_ID odstránené, žiadne mediation adaptéry. Požiadavky veku sa nastavia pred inicializáciou SDK. Vekový režim je v rámci Activity nemenný.
- Len pripravená reklama priamo pri gameOver. Žiadne oneskorené zobrazenie, menu, návrat z pozadia či reklama staršia ako hodinu. Pri výpadku siete možno hrať.
- Pred verejným vydaním overiť AdMob prepojenie s Play aplikáciou, schválenie aplikácie/ad unit, prípadné overenie app-ads.txt a rodinné nastavenia (vhodný obsah, možnosť zavretia reklamy podľa Families, žiadne neschválené reklamné zdroje). Externé nastavenia účtu neboli týmto commitom zmenené.
- V Play Console zmeniť reklamy na Áno a znovu prejsť Cieľové publikum/Reklamy. Aktualizovať Data safety: AdMob môže zbierať a zdieľať približnú polohu z IP, interakcie s aplikáciou/reklamou, diagnostiku a zariadenie/iné ID (napr. App Set ID), aj pri nepersonalizovaných reklamách. Nezamieňať tieto ID s odstráneným Android AD_ID. Účely podľa SDK: reklama, analytika, prevencia podvodov. Tieto údaje nemožno všetky označiť ako voliteľné iba preto, že rebríček je voliteľný. Osobitne preveriť UMP. Verejná politika obsahuje údaje pre starú 1.0.8 aj novú 1.0.9.
- Najprv interný test novej verzie: všetky vekové voľby (oddelená čistá testovacia inštalácia), formulár pre dospelých, detský režim bez dospelého formulára, zlyhanie siete, návrat z reklamy, pause/restore a rebríček. Automatické skúšky nepokrývajú obsah živých kreatív ani stav AdMob účtu.

Zdroje: https://developers.google.com/admob/android/targeting ; https://developers.google.com/admob/android/privacy/gdpr ; https://developers.google.com/admob/android/privacy/play-data-disclosure ; https://support.google.com/admob/answer/6223431 ; https://support.google.com/googleplay/android-developer/answer/12955712