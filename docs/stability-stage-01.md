# Etapa 01 – Stabilita a ochrana dat (2026-12-11)

Větev feature/activity-clock-czech. Testovací fork neinstaluje aktualizace upstreamu. Identifikátor aplikace zůstává stejný kvůli zachování nastavení; samostatný produkční identifikátor a podepisovací klíč vyžadují zvláštní migraci.

- Nastavení, úložiště pluginů, registr a zástupci EXE používají dočasný soubor, synchronizaci souboru a přejmenování. Uchovává se jedna předchozí platná generace `.json.bak`.
- Poškozená běžná data se načtou ze zálohy. Bez platné kopie se zápis odmítne. Registr a autorizace EXE se při poškození neobnovují automaticky; obnovené nastavení neobsahuje probe granty.
- Aktualizace pluginu zachovává předchozí balíček do úspěšného zápisu registru. Při restartu se kontrolují adresáře rollback podle uložených hashů.
- Odinstalace archivuje data v app_data_dir/plugins/archive/<id>/<timestamp>/, včetně předchozí kopie. Neobnovuje je automaticky při další instalaci. Zástupce EXE a monitorovací oprávnění se odstraňují. Archiv lze obnovit ručně při vypnuté aplikaci, pouze pro důvěryhodnou instalaci stejného pluginu. Archiv není šifrovaný a nechrání před ztrátou disku.
- CI doplňuje frontendové unit testy. Nové testy pokrývají obnovu JSON a odmítnutí poškozených dat.

Přejímka: simulovat přerušený zápis, poškozený JSON, selhání aktualizace, restart v průběhu aktualizace, odinstalaci a opakovanou instalaci. Ověřit, že kontrola aktualizací původní aplikace neprobíhá. Zkoušky ve Windows a úplné oddělení instalací dosud nejsou provedené.
