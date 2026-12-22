# Changelog

## 0.72.2 — Ilości przy pozycjach faktury, orzeszki bez przypomnienia (2026-12-22)

- **Koszty: ilość osobno.** Przy każdej pozycji z faktury ilość stoi po prawej,
  pogrubiona („20 worków”), a pozycje oddziela cienka linia. Nazwę i ilość poprawia
  się osobno.
- **Pulpit:** kafelek o brakujących specyfikacjach wypłaty nie liczy osób, które są
  orzeszkami. Wcześniej pomijał tylko tych, którzy byli nimi przez cały poprzedni
  miesiąc.

## 0.72.1 — Pełny opis faktury w punktach, nowe rodzaje kosztów (2026-12-22)

- **Koszty: opis w punktach.** Każda pozycja z faktury ma swoją linię, a okno
  rozciąga się tak, żeby wszystko było widać. Wcześniej opis był jedną linią, która
  ucinała się w połowie. Tak samo wygląda faktura otwarta później, z Kosztów albo
  z projektu. Każdy punkt da się poprawić: Enter dodaje nowy, Backspace w pustym go
  usuwa.
- Odczyt faktury zapisuje teraz **wszystkie pozycje z ilościami**, a nie krótkie
  streszczenie.
- Nowe rodzaje kosztów: **Wywóz śmieci** i **Administracja** (księgowość, ubezpieczenie,
  programy, telefon, prąd). Odczyt faktur sam je rozpoznaje.
- Kwoty z öre mają zawsze dwa miejsca po przecinku („987,20”, nie „987,2”).

## 0.72.0 — Koszty z faktur, moms do odzyskania, termin podatku (2026-12-22)

- Nowa pozycja **Koszty** w menu „Więcej” (tylko admini). Faktura, która przyjdzie
  na skrzynkę firmową, jest odczytywana automatycznie i czeka jako propozycja:
  dostawca, projekt, opis, numer, daty, kwota bez moms, moms i razem, z PDF-em
  w załączniku. **Dopóki ktoś z adminów jej nie zatwierdzi, nigdzie się nie liczy.**
- Pola, których odczyt nie jest pewny, świecą się na pomarańczowo. Wszystko można
  poprawić przed zatwierdzeniem i później; zatwierdzenie można cofnąć, a koszt
  usunąć. „To nie koszt” odkłada fakturę do „Odrzuconych”, skąd da się ją przywrócić.
- **Powiadomienie** dla adminów o każdej nowej fakturze: kwota, dostawca, projekt.
  Kliknięcie otwiera od razu ten koszt.
- Faktury papierowe: zdjęcie albo plik z telefonu (dane wypełnią się same) lub wpis
  ręczny. Ta sama faktura dodana drugi raz pokazuje ostrzeżenie.
- **Moms do odzyskania**: suma na Pulpicie i w Kosztach z dniem rozliczenia, a na
  osobnym ekranie podział kwartał → miesiąc → faktura.
- Projekt: na dole sekcja **Koszty** z sumą bez moms i podziałem na rodzaje.
- Pulpit: karta „Koszty do zatwierdzenia” (tylko gdy coś czeka) i linia „zakupy”
  przy zysku miesiąca. Zysk na Pulpicie, w Finansach, Raportach i Rezultacie
  odejmuje zatwierdzone zakupy **bez moms**. W Rezultacie zakupy wchodzą też do
  wyniku projektu.
- Karta wpływów: w **styczniu i sierpniu** podatek płaci się do **17.**, nie do
  12. (firma z obrotem do 40 mln kr). Gdy termin wypada w weekend, przechodzi na
  poniedziałek, więc najbliższy to 18 stycznia 2027.

## 0.71.0 — Pulpit: zysk i wpływy (2026-12-16)

- Pulpit admina (Finanse): **Zysk miesiąca** na całą szerokość, z podpisem
  „przychód X • koszty pracy Y” (wydatki dopisują się tylko, gdy są).
- Pod nim karta **wpływów**: ile jest zafakturowane i czeka na płatność, ile
  faktur i czy coś jest po terminie (na czerwono z kwotą).
- Rozpisanie na terminy: **do 12.** (na podatek) i **do 24.** (na wypłaty),
  z kwotą, liczbą faktur i za ile dni. Faktura trafia pod najbliższy 12. albo
  24. w dniu terminu lub po nim; termin 25.–31. liczy się do 12. kolejnego
  miesiąca. Faktury po terminie nie są wliczane w terminy.
- Rozpisanie na terminy jest **zwinięte**: strzałka (albo tapnięcie w górę
  karty) rozwija je i zwija. Telefon pamięta, jak je zostawiłeś.
- Na dole **Do zafakturowania** (zawsze widoczne): ta sama kwota co
  w Finansach (liczba projektów i ile czeka na zatwierdzenie godzin).
  Tapnięcie otwiera Finanse.
- Kafelek „Nadchodzące wpłaty” zniknął (zastąpiony kartą wpływów). Pracownicy
  bez dostępu do Finansów widzą Pulpit bez zmian.

## 0.70.0 — Orzeszki: zapłać kwotą (2026-12-11)

- W oknie „Zapłać” przełącznik **Godziny | Kwota**. W „Kwocie” wpisujesz, ile
  dałeś (np. 5 000 kr), a aplikacja zaznacza najbliższą liczbę pełnych godzin
  (przy remisie mniej godzin). „Wszystko” wpisuje wartość wszystkich
  zatwierdzonych, niezapłaconych godzin.
- Karta pod polem: ile godzin będzie zapłaconych i za jakie dni, porównanie
  z sąsiednią możliwością (np. „31 h to 4 960 kr, bliżej 5 000 kr niż 32 h”)
  i dzień zapłacony tylko w części.
- Zapisuje się kwota faktycznie dana. Różnica zostaje w rozliczeniu miesiąca
  („Zostało” albo „Nadpłata”).
- Za mało (mniej niż pół godziny pracy) albo za dużo (więcej, niż warte są
  wszystkie zatwierdzone godziny): komunikat i zapis zablokowany. Tę samą regułę
  pilnuje baza: funkcja `orzeszek_pay_amount` (migracja 0087).
- Lista Orzeszków: gdy wszystkie godziny są zapłacone, a zostało parę koron,
  znaczek pokazuje kwotę zamiast „Zostało 0 h”.

## 0.69.0 — Orzeszki (2026-12-11)

- Nowa zakładka **Orzeszki** w „Więcej”, zaraz pod „Zespołem” (ikona orzecha).
  Widzą ją tylko admini (flaga `orzeszki_view`, tylko dla adminów).
- Miesiąc po miesiącu: suma godzin, koszt, zapłacone i zostało, pasek
  (zapłacone / zatwierdzone / niezatwierdzone), karta każdej osoby z projektami
  i kosztem. Karta „Do zapłaty łącznie” zbiera zaległości ze wszystkich miesięcy.
- Koszt orzeszka = stała stawka netto × godziny, bez dodatków. Liczy się tak
  samo wszędzie: Finanse, saldo na Pulpicie, Rezultat, Raporty, podsumowanie
  projektu. Godziny sprzed daty „od kiedy” liczą się jak u zwykłego pracownika.
- Płatności w godzinach: „Zapłać” proponuje pełne dni, płaci się tylko
  zatwierdzone godziny, po kolei od początku miesiąca. Płatność można usunąć
  (z potwierdzeniem). Szczegóły osoby: płatności, projekty, dni ze statusem.
- Godziny (tylko admin): zapłacone dni orzeszka na niebiesko, w liście i oknie
  dnia znaczek „Zapłacone” z monetą; orzech przy imieniu w dzienniku.
- Profil pracownika: na samej górze karta „Orzeszek” (przełącznik, stawka,
  od kiedy; stawka trafia do historii stawek). Na liście Zespołu znaczek.
- Orzeszki znikają dla pozostałych pracowników (lista osób, godziny,
  nieobecności, raporty, statystyki projektu, powiadomienia). Sam orzeszek
  widzi aplikację jak dotąd. Link do raportu dla klienta: bez ich nazwisk,
  ale ich godziny są w sumach projektów.
- Przypomnienie o odcinkach wypłat nie liczy osoby, która była orzeszkiem
  przez cały miesiąc. Migracja 0086.

## 0.68.1 — kilka wpisów godzin w ciągu dnia (2026-12-11)

- Pulpit pracownika: w karcie „Dzisiaj” przy każdym wpisie widać aktywność,
  np. „Brahegatan 54 · Łazienki 5 h” — przy dwóch wpisach na jednym projekcie
  widać, co już jest wpisane.
- Pod nią, gdy na dziś jest już wpis, karta „Dodaj kolejny wpis — inna
  aktywność albo inny projekt” otwiera formularz godzin od razu na Pulpicie
  (wcześniej po pierwszym wpisie na Pulpicie nie było żadnego przycisku;
  dalej działa też czerwony „+” w zakładce Godziny).
- Formularz godzin: po „Zapisz i dodaj kolejny” projekt i dzień zostają,
  a aktywność trzeba wybrać od nowa (ta sama dawała błąd duplikatu).
- Jaśniejszy komunikat duplikatu (4 języki): „Na ten dzień jest już wpis
  w tym projekcie z tą samą aktywnością. Wybierz inną aktywność albo popraw
  tamten wpis.” Zasada bez zmian: różne projekty i różne aktywności w jeden
  dzień — tak; ten sam projekt + ta sama aktywność dwa razy — nie.
- Powiadomienia (dzwonek i push) bez długiego myślnika „—”: „20 h zatwierdzone
  do wypłaty”, „• Serhii Dmytruk: 40 h”, „Lidingö: 38 400 kr, 1 dzień po
  terminie.”, „OF-2026-007 • tytuł • klient”, przypomnienie o godzinach jako
  dwa zdania. Dotyczy nowych powiadomień; migracja 0085.

## 0.68.0 — numer projektu (2026-11-27)

- Projekt może mieć numer, np. **P2612** (od 2027: P2701…). Wpisujesz go
  w formularzu projektu (nowy i edycja) — pod polem widać poprzedni numer
  („Poprzedni: P2612 · Skeppstavägen 23”), a przycisk „Wstaw P2613” wpisuje
  kolejny jednym kliknięciem. Ten sam numer nie może być w dwóch projektach.
- Projekty z numerem mają na karcie szynę w kolorze projektu z numerem
  pionowo (P / 2 / 6 / 1 / 2). Projekty bez numeru wyglądają jak dotąd.
- Szukanie po numerze: na liście projektów i w specyfikacjach faktury.
  Wybór projektu w nowej specyfikacji to teraz lista z wyszukiwaniem
  (po numerze, nazwie i kliencie). Migracja 0084.

## 0.67.4 — nieobecności: tylko urlop i bezpłatny (2026-11-20)

- Przy zgłaszaniu nieobecności do wyboru są już tylko „Urlop” (sv. Semester)
  i „Bezpłatny”; domyślnie „Urlop”. „Chorobowe”, „VAB” i „Inne” zniknęły
  z listy. Zapisane wcześniej nieobecności tych typów zostają i dalej się
  wyświetlają (Dziennik, raporty, Rezultat).

## 0.67.3 — ten sam zysk na Pulpicie, w Finansach i w Rezultacie (2026-10-26)

- Pulpit („Zysk miesiąca”) i Finanse („Zysk okresu”, „Wypracowane”, wykres)
  liczą teraz przychód z projektów na ryczałt tak jak Rezultat. Wcześniej
  ryczałt miał tam przychód 0 kr, a koszt pracy przy nim się odejmował —
  w październiku Pulpit pokazywał +59 548 kr zamiast +87 948 kr (różnica:
  Långbrokungens väg 10 i Tjädern 6, razem 28 400 kr).
- Jeden wspólny wzór w bazie (`hours_revenue`, migracja 0083) dla wszystkich
  trzech miejsc. Rezultat bez zmian.

## 0.67.2 — wyraźniejszy przycisk zatwierdzania godzin (2026-10-26)

- „Zatwierdź godziny z okresu” w Dzienniku ma jasnozielone tło i zielony
  napis — kolor zatwierdzonych komórek tabeli — zamiast szarego, który
  zlewał się z tłem.

## 0.67.1 — Rezultat: bloki w stylu notatek (2026-10-23)

- „Prognoza na koniec roku”, „Prognoza na cały miesiąc” oraz każdy punkt
  „Co zadziałało” / „Na co uważać” to teraz blok-notatka: kolorowa belka
  z lewej (zielona / czerwona / pomarańczowa — kolory bez zmian), szare tło
  jak kafelki i zaokrąglone rogi. Zamiast cienkiej kreski, czerwonej ramki
  przerywanej i kropek. Objaśnienie prognozy roku trochę większe.

## 0.67.0 — nowy wykres „Przebieg okresu” w Finansach (2026-10-22)

- Wykres w Finansach wygląda teraz jak w Rezultacie: czarne słupki to
  wypracowane, szare to koszty, a nad każdym tygodniem (w trybie „Tydzień” —
  dniem) widać zysk na zielono albo stratę na czerwono.
- Dotknięcie tygodnia/dnia pokazuje pod wykresem kartę: wypracowane, koszty
  (praca i paragony osobno) i zysk. Domyślnie wybrany jest bieżący tydzień,
  liczony „do dziś”.
- Większe, czytelne napisy i pełna wysokość słupków (wcześniej skala sięgała
  np. 100 tys. przy 52 tys., więc słupki zajmowały pół wykresu).
- Legenda i szczegóły w języku użytkownika (wcześniej zawsze po polsku).
  „Struktura kosztów” bez zmian.

## 0.66.1 — wyraźniejszy przycisk archiwum (2026-10-22)

- „Przenieś do archiwum” na karcie pracownika ma jasnoczerwone tło i czerwony
  napis (zamiast szarego) — widać, że to poważna akcja, a nie myli się
  z pełnym czerwonym „Dezaktywuj konto” / „Aktywuj konto” obok.

## 0.66.0 — archiwum pracowników i poprawki z przeglądu (2026-10-22)

- **Archiwum zamiast usuwania pracownika.** „Usuń pracownika” kasował jego
  godziny, nieobecności, stawki i wypłaty — znikały z Finansów i Rezultatu.
  Teraz „Przenieś do archiwum”: logowanie zablokowane, powiadomienia
  wyłączone, osoba znika z Zespołu i z wyboru pracownika, ale **wszystkie
  dane zostają**. Zespół → Archiwum (tylko admin) pokazuje byłych pracowników
  i pozwala przywrócić (wraca z zablokowanym logowaniem; „Aktywuj konto”
  włącza je z powrotem). Migracja 0080 zastosowana tego samego dnia (w wersji
  bez poleceń usuwających — archiwizacja korzysta z dezaktywacji konta);
  stary przycisk trwałego usuwania zniknął, a sama funkcja jest zablokowana.
- Oferta: otwarcie przez klienta liczy się najwyżej raz na 30 minut — koniec
  serii powiadomień „Klient otworzył ofertę” przy odświeżaniu (0078).
- Publiczny link do raportu nie zawiera już notatek nieobecności (0079).
- Zatwierdzanie godzin: pracownik dostaje powiadomienie tylko o wpisach,
  które naprawdę zostały zatwierdzone.
- Wysyłka e-maila z wizualizacją działa też dla osób z samymi uprawnieniami
  do wizualizacji (0082).
- Bezpieczeństwo: porządki w uprawnieniach funkcji bazy (0081), łatka
  react-router 7.18.4.
- Czytelność: ciemniejszy pomarańcz ostrzeżeń (`#b34700`) i zieleń (`#256b29`)
  w tekstach i odznakach — kontrast zgodny z normą WCAG (np. terminy faktur,
  „Czeka na zmianę hasła”, „Push”, zysk w Finansach). Kolory projektów,
  priorytetów i znaczników na mapie bez zmian.

## 0.65.4 — komunikaty błędów w języku użytkownika (2026-10-22)

- Komunikat o zdublowanym wpisie godzin („na ten dzień istnieje już wpis…”)
  pokazuje się teraz w języku pracownika (pl/sv/en/uk) — wcześniej zawsze po
  polsku, także przy ukraińskim i szwedzkim.
- Tak samo błędy przesyłania zdjęć projektu i zdjęcia profilowego oraz dwa
  komunikaty ekranu logowania (zły format loginu, brak konta administratora).

## 0.65.3 — Rezultat: ryczałt w toku według planu godzin (2026-10-21)

- Ryczałt projektu w toku z wpisanymi planowanymi godzinami rozkładany jest na
  miesiące według planu (np. 20 000 kr / 20 h plan = 1 000 kr za każdą godzinę),
  więc wynik minionego miesiąca nie zmienia się, gdy dochodzą kolejne godziny.
  Po zakończeniu projektu, bez planu albo po przekroczeniu planu — według faktycznych
  godzin, jak dotąd (migracja 0077).

## 0.65.2 — Rezultat: szwedzkie święta i świeże dane (2026-10-21)

- Dni robocze (prognoza, wykorzystanie czasu, tempo) bez szwedzkich świąt:
  Nowy Rok, Trzech Króli, Wielki Piątek, Poniedziałek Wielkanocny, 1 maja,
  Wniebowstąpienie, 6 czerwca, Midsommarafton, Wigilia, Boże Narodzenie, Drugi
  dzień świąt i Sylwester.
- Rezultat odświeża się od razu po dodaniu/zmianie godzin, faktur i narzutów
  oraz przy każdym wejściu w zakładkę.

## 0.65.1 — Rezultat: dokładniejszy opis miesiąca (2026-10-21)

- Opis miesiąca w trzech akapitach, jak analiza księgowego:
  **ludzie i czas** (ile godzin w ilu dniach roboczych, wykorzystanie dostępnego czasu,
  kto i kiedy był nieobecny — np. „Petro i Serhii – bezpłatne wolne 17–28 sie”,
  największa zmiana w zespole, tempo miesiąca w toku), **pieniądze** (przychód
  i koszt pracy, zmiana wobec poprzedniego miesiąca, dlaczego zmieniła się marża:
  przychód i koszt jednej godziny, porównanie ze średnim miesiącem roku),
  **projekty** (najlepszy i drugi z udziałem w zysku miesiąca, prognoza).
- RPC `results_year` zwraca nieobecności z imieniem i datami (migracja 0076).

## 0.65.0 — Rezultat: więcej w karcie roku (2026-10-21)

- **Prognoza zysku na koniec roku** (spokojnie: zielona kreska z boku, zielona kwota
  „~ +574 tys. kr zysku”): wynik do dziś + reszta bieżącego miesiąca + pozostałe
  miesiące po średniej z ostatnich (maks. 3) miesięcy.
- **Pieniądze w roku:** zafakturowano, wpłynęło, czeka (w tym po terminie), średni
  czas płacenia klientów i która faktura jest po terminie.
- **Na godzinę pracy:** przychód, koszt i zysk z 1 h.
- **Projekty w roku:** ile z godzinami (w toku / zakończone / wstrzymane), najlepszy
  i najsłabszy projekt roku — plakietki cienką czcionką.
- Odstęp po falce we wszystkich prognozach („~ +114k”). RPC `results_year` zwraca
  też status projektu (migracja 0075).

## 0.64.0 — Checklista: odhaczone zadania znikają po 7 dniach (2026-10-21)

- Na Pulpicie (lista prywatna i firmowa) zadania odhaczone ponad 7 dni temu
  nie są już pokazywane. W bazie zostają (do przyszłych analiz) — znikają tylko z widoku.

## 0.63.3 — Rezultat: paski jako udział i przewijany zespół (2026-10-21)

- Projekty w miesiącu: pasek = udział projektu w zysku miesiąca (jak w Finansach),
  z dopiskiem „39% zysku miesiąca”; projekty na minusie mają pusty pasek („bez zysku”).
- Klienci roku: pasek = udział klienta w przychodzie całego roku („30% przychodu roku”),
  zamiast porównania z największym klientem.
- Zespół w miesiącu przewijany w bok — więcej niż 5 osób nie spada do drugiego rzędu.

## 0.63.2 — Rezultat: wybór roku i czytelniejsza legenda (2026-10-21)

- Wybór roku jak wybór okresu w Finansach: okrągłe przyciski ‹ › przy krawędziach,
  na środku rok i pod nim zakres miesięcy z danymi (np. „lipiec – październik”).
- Legenda wykresu: próbki w kształcie słupków (Przychód, Koszty, Prognoza) i jedno
  zdanie „Liczba nad słupkiem to wynik miesiąca, a z falką ~ prognoza na cały miesiąc”
  zamiast trzech osobnych napisów.

## 0.63.1 — Rezultat: prognoza w czerwieni aplikacji (2026-10-21)

- Prognoza na wykresie (kreskowany kawałek słupka i „~liczba”), ramka „Prognoza na
  cały miesiąc” i plakietka „W toku” w delikatnej czerwieni akcentu zamiast pomarańczu.

## 0.63.0 — Nowa zakładka „Rezultat” (2026-10-21)

- **Rezultat** (w „Więcej” pod Raportami i Finansami — nowa kolejność: Raporty,
  Finanse, Rezultat): wynik roku, przychód, koszty, marża i podsumowanie słowami;
  wykres sty–gru przewijany w bok (przychód i koszty / wynik / godziny) z prognozą
  bieżącego miesiąca; po kliknięciu miesiąca jego analiza pod wykresem: komentarz,
  „Co zadziałało”, „Na co uważać”, wynik projektów, godziny zespołu, pieniądze na
  koncie (wpływy = zapłata za wcześniejszą pracę); na dole klienci roku.
- Komentarze układane regułami z liczb (bez AI, we wszystkich 4 językach).
  Ostrzeżenia tylko przy prawdziwych problemach (faktura po terminie, projekt na zero).
- Przychód liczony w miesiącu wykonania pracy; ryczałty rozłożone według godzin.
  Dane z RPC `results_year` (migracja 0073).
- Flaga **Rezultat** (`results_view`) tylko dla adminów, nadawana świadomie
  w „Funkcje dodatkowe administratora” (admin nie ma jej automatycznie).
- Zmiana uprawnień działa od razu bez restartu: aplikacja nasłuchuje swojego
  profilu (realtime, migracja 0074).

## 0.62.0 — Godziny: kto dodał i kto edytował wpis (2026-10-21)

- W oknie „Edytuj wpis” na dole mała szara informacja: „Dodano · awatar, osoba ·
  data i godzina”, a gdy wpis był poprawiany — druga linijka „Edytowano · …”.
- Widoczne tylko dla osób z uprawnieniem do edycji godzin wszystkich (admin).
  „Edytowano” pokazuje się dla zmian od 0.61.2 (wcześniej nie było zapisywane).

## 0.61.2 — Zespół: poprawne „ostatnio aktywny” + kto edytował godziny (2026-10-21)

- **Ostatnio aktywny:** sygnał obecności z aplikacji w ogóle nie był wysyłany
  (zapytanie supabase-js rusza dopiero po `.then()`), więc data zmieniała się tylko
  przy dodaniu godzin. Teraz odświeża się ok. raz na minutę, gdy ktoś używa aplikacji.
- **Autor wpisu godzin** nie zmienia się już przy edycji — gdy admin poprawi godziny
  Dawida, wpis dalej jest „dodany przez Dawida”.
- **Kto edytował:** nowe kolumny `updated_by` / `updated_at` w `work_hours`
  (migracje 0071–0072, trigger stempluje tylko zmianę godzin/daty/projektu/aktywności/
  opisu/osoby, nie samą zmianę statusu). Na razie tylko w bazie, bez widoku w UI.

## 0.61.1 — Finanse: pełna ramka listy opłaconych faktur (2026-10-21)

- Ramka wokół listy w oknie „Opłacone faktury” była rysowana na zewnątrz i okno ją
  ucinało (brak boków, ucięte rogi) — teraz jest w środku listy i widać cały obrys.


## 0.61.0 — Finanse: porównanie okresów, klikalna struktura kosztów, opłacone faktury (2026-10-21)

- **Kafle:** zamiast podpisów („godziny × stawki…”) plakietka z % i „vs 1–21 wrz” —
  porównanie z tym samym kawałkiem poprzedniego miesiąca (zamknięty miesiąc vs cały
  poprzedni, tydzień vs poprzedni tydzień). Zielone = lepiej, czerwone = gorzej,
  także przy kosztach (wzrost kosztów na czerwono). „Czeka na płatność” — stan na dziś.
- **Struktura kosztów:** na kole 5 największych projektów + szary „Pozostałe”, pod
  spodem lista wszystkich (pasek = udział w kosztach). Klik w wiersz albo łuk zaznacza
  projekt i otwiera „Koszty projektu”: godziny, kto pracował (z awatarami), przychód,
  wypłaty (z semesterersättning), inne koszty i ile zostało ze stonowanym paskiem.
- **Opłacone faktury:** na liście 3 ostatnie + „Pokaż więcej opłaconych faktur”.
  Okno z filtrem klienta i miesiąca, liczbą i sumą oraz stronami ‹ › — na stronie
  tyle faktur, ile mieści się na ekranie bez przewijania.


## 0.60.2 — Poprawki: tytuł „Dodawanie godzin”, inicjały na zaznaczonej osobie (2026-10-19)

- Arkusz wyboru w Godzinach ma tytuł „Dodawanie godzin” (zamiast „Dodaj”).
- Masowe dodawanie: zaznaczona osoba bez zdjęcia ma inicjały na pełnej
  czerwieni — wcześniej kółko zlewało się z tłem pigułki.


## 0.60.1 — Poprawki: Zespół, uprawnienia, wybór „Dodaj” (2026-10-19)

- Zespół: „Push” / „Bez powiadomień” tylko w szczegółach osoby, nie na liście.
- Karta admina nazywa się „Funkcje dodatkowe administratora”.
- Włączenie sobie flagi (np. masowe godziny) działa od razu — bez restartu
  aplikacji (odświeżenie profilu sesji po zapisie uprawnień).
- Arkusz „Dodaj” w Godzinach: opcje na całą szerokość, bez karty w środku.


## 0.60.0 — Kafelek powiadomień na Pulpicie i masowe dodawanie godzin (2026-10-19)

- **Powiadomienia:** osoba bez pusha ma na Pulpicie stały kafelek (zamiast
  jednorazowego okienka): „Włącz powiadomienia”, w Safari na iPhonie „Dodaj
  aplikację na ekran” z instrukcją, a po odmowie — gdzie włączyć w iPhonie.
  Znika dopiero po włączeniu. W Zespole admin widzi „Push” / „Bez powiadomień”
  (RPC `push_status`, migracja 0070).
- **Masowe dodawanie godzin:** nowa flaga w uprawnieniach osoby (u adminów
  w karcie „Funkcje dodatkowe”) — nie włącza się sama adminowi i wymaga „Edycji
  godzin wszystkich”. Z flagą „+” w Godzinach pyta: „Dodaj godziny” albo
  „Masowe dodawanie godzin”. Formularz: osoby (pigułki), projekt, aktywność,
  data, godziny dla każdej osoby, opis → osobny wpis dla każdego.


## 0.59.1 — Ukryte nieużywane moduły: Paragony i Prace dodatkowe (2026-10-19)

- Paragony znikają z Finansów, szczegółów projektu (sekcja kosztów), Pulpitu
  (kafelek kosztów) i z panelu uprawnień; adres /finanse/paragony przekierowuje
  do Finansów. Zakładka Finanse tylko dla `finance_view`.
- Prace dodatkowe znikają ze szczegółów projektu.
- Nic nie jest kasowane — przełącznik w `src/lib/featureFlags.ts` przywraca oba.


## 0.59.0 — Wymuszona aktualizacja, animowane logo, liczniki i sukces na Pulpicie (2026-10-19)

- **Wymuszona aktualizacja:** gdy wyjdzie nowa wersja, na środku ekranu pojawia
  się okno (tło przyciemnione i rozmyte), bez X i bez „Później" — jedyny
  przycisk „Aktualizuj teraz". Pod spodem wszystko zablokowane. Strony publiczne
  (klient) dalej aktualizują się same.
- **Logo BFTM:** przy otwarciu aplikacji i po powrocie do niej czerwień wjeżdża
  od lewej (napis biały na czerwonym) i wyjeżdża w prawo. Klik w logo → Pulpit.
- **Liczniki na Pulpicie:** wartości w kafelkach odliczają od zera przy wejściu.
- **Sukces po dodaniu godzin:** czerwona karta robi się zielona z rysującym się
  ptaszkiem, „Dodano X h", projekt · aktywność i opis; jeden połysk, po ~2 s
  (z opisem dłużej) pojawia się karta „Dziś" z krótkim podświetleniem.
- Wszystkie animacje wyłączają się przy „Ogranicz ruch" w iPhonie.


## 0.58.2 — Finanse: bez kropki w „pozostało … ≈ kwota" (2026-10-14)

- Podpowiedź „Do zafakturowania": „pozostało 110 h ≈ 50 600 kr" — usunięta
  kropka-separator (4 języki).


## 0.58.1 — Finanse: nowe kolory paska „Do zafakturowania" (2026-10-14)

- Pasek: zatwierdzone godziny na zielono, niezatwierdzone na czerwono w paski;
  „+N h" i przycisk „Zatwierdź" też czerwone (spójne z paskiem).
- Kwota „≈ … kr" w osobnej linii, bez kropki-separatora.


## 0.58.0 — Projekty: podpowiedź „Brak godzin od N dni" + porządki bezpieczeństwa (2026-10-14)

- Karta aktywnego projektu (tylko z `projects_edit`): gdy od 21+ dni nie ma
  godzin (albo nigdy nie było — liczone od utworzenia), pokazuje „Brak godzin od
  N dni" z przyciskiem „Zakończ". Potwierdzenie → status „Zakończony"; projekt
  znika z listy przy dodawaniu godzin, godziny i faktury bez zmian. Projekt
  firmowy pomijany. Dane: RPC `project_last_hours` (migracja 0069).
- Bezpieczeństwo: `daily_hours_reminder()` nie jest już wywoływalna przez
  RPC (anon/authenticated) — wcześniej dało się nią wysłać pracownikom
  powtórzone pushe (migracja 0068). Cron działa bez zmian.


## 0.57.0 — Pulpit: „Jak wczoraj" — godziny wypełnione ostatnim wpisem (2026-10-14)

- Czerwona karta „Dzień dobry!" (pracownik bez godzin na dziś) ma pod białym
  przyciskiem drugi, półprzezroczysty: „Jak wczoraj · projekt • 10,5 h"
  („Jak w piątek" do 6 dni wstecz, starsze — „Jak ostatnio").
- Klik NIE zapisuje — otwiera zwykły formularz godzin wypełniony ostatnim
  wpisem (projekt, aktywność, godziny, opis) z datą dziś i banerem „Uzupełnione
  jak wczoraj (…). Sprawdź i zmień, jeśli trzeba."; zmiana godzin pokazuje
  przy etykiecie, ile było wczoraj. Zapis dopiero po „Zapisz".
- Bez wcześniejszych wpisów przycisk się nie pokazuje.


## 0.56.0 — Faktury po terminie: karta na Pulpicie, push, kontakt z klientem (2026-10-14)

- Pulpit (admin / `finance_view`): karta „1 faktura po terminie" z kwotą,
  projektem i liczbą dni; tap → Finanse.
- Push + powiadomienie o 8:00: dzień po terminie, potem co 7 dni, aż faktura
  będzie opłacona (migracja 0067, cron `overdue-invoice-reminder`, treść w języku
  odbiorcy). Tap w powiadomienie → Finanse.
- Okno faktury po terminie: czerwony pasek „N dni po terminie" + klient oraz
  przyciski „Zadzwoń" / „E-mail" (tel:/mailto: z karty klienta — nic nie
  wysyłamy z aplikacji). Przyciski widać tylko, gdy klient ma telefon/e-mail.


## 0.55.0 — Finanse: niezatwierdzone godziny przy „Do zafakturowania" (2026-10-14)

- Pod projektem godzinowym widać pasek: gotowe do faktury (czerwony) i czekające
  na zatwierdzenie (pomarańczowe paski) + „+42 h czeka na zatwierdzenie • ≈ kwota".
- Przycisk „Zatwierdź" (tylko z uprawnieniem `hours_approve`) — najpierw okno
  z podziałem na osoby, po zatwierdzeniu kwota do faktury przelicza się od razu.
- Projekt z samymi niezatwierdzonymi godzinami też pojawia się na liście
  („brak zatwierdzonych godzin", bez przycisku „Faktura").
- Zatwierdzanie godzin (także w zakładce Godziny) odświeża Finanse.


## 0.54.0 — Godziny: niższe pole daty z kalendarzem (2026-10-12)

- Pole „Data" w formularzu godzin ma wysokość przycisków „Dziś"/„Wczoraj"
  i pokazuje dzień tygodnia (np. „pon. 12 paź 2026").
- Klik w pole rozwija kalendarz w stylu nieobecności (wybór jednego dnia);
  wybór dnia albo „Dziś"/„Wczoraj" zwija go z powrotem.
- Działa przy dodawaniu i edycji (również przez admina).


## 0.53.1 — Finanse: faktury nad rentownością projektów (2026-10-12)

- Sekcja „Faktury" przeniesiona nad „Rentowność projektów" — nie trzeba
  przewijać na sam dół, żeby do niej dotrzeć.


## 0.53.0 — Finanse: kalendarzyk i licznik dni przy fakturach (2026-10-12)

- Każda faktura ma po lewej kalendarzyk z dniem i miesiącem wpływu (nieopłacona
  → termin płatności, opłacona → dzień wpłaty); kolor paska = status.
- Kolejność chronologiczna: najbliższy wpływ na górze, opłacone — najnowsze na górze.
- Po prawej zamiast plakietki statusu licznik dni: „za 6 dni", „jutro", „dziś",
  „−10 dni" (po terminie), „7 dni temu" (opłacona) — z odmianą w 4 językach.
- Kwota przeniesiona do drugiej linii (pogrubiona) — nie jest już ucinana.


## 0.52.0 — Projekty: własny kolor projektu (paleta + picker) (2026-09-23)

- Do palety kolorów projektu doszedł „własny kolor" — natywny picker pozwala
  wybrać dowolny odcień (koniec z powtarzającymi się kolorami). Gotowe swatche
  zostają dla szybkiego wyboru; kolor spoza palety jest podświetlany jako aktywny.


## 0.51.4 — Godziny: suma widoczna dla pracownika przy budżecie godzin (2026-09-09)

- Pracownik widzi łączną sumę godzin i pasek postępu, ale TYLKO gdy projekt ma
  budżet godzin (np. 25/110 h) — wtedy pasek ma sens. Bez budżetu suma dalej
  ukryta (tylko admin/hours_view_all). Migracja 0066 (project_stats zwraca sumę
  przy budżecie lub uprawnionym).
- Kto pisał godziny (podział na osoby) nadal tylko dla admina/hours_view_all.


## 0.51.3 — Godziny: pracownik nie widzi łącznej sumy na projektach (2026-09-09)

- Łączną sumę godzin na projekcie (wszyscy) widzi tylko admin / osoba z flagą
  „podgląd wszystkich godzin" — zarówno na liście projektów, jak i w szczegółach.
  Pracownik ma na projekcie tylko „+ Dodaj"; swoje godziny widzi w zakładce
  Godziny. Wymuszone też po stronie bazy (migracja 0065 — project_stats zwraca
  sumę tylko uprawnionym).


## 0.51.2 — Projekt firmowy: belka szczegółów jak na liście (2026-09-09)

- Górna belka w szczegółach projektu firmowego ma teraz ten sam wygląd co na
  liście: delikatny czerwony gradient + logo firmy, bez znaczka „Aktywny".


## 0.51.1 — Projekt firmowy: uproszczony widok + opis (2026-09-09)

- Projekt firmowy dostaje u góry opis „Tutaj piszemy godziny związane z pracą
  i organizacją firmy." (i18n, 4 języki) i nie pokazuje daty realizacji.
- Pracownik: na liście nie widzi sumy godzin firmowych (tylko admin); w
  szczegółach ukryte aktywności, prace dodatkowe i suma godzin — zostaje samo
  dodawanie godzin i zdjęcia.
- Admin: pełny widok (aktywności, godziny z sumą, prace dodatkowe, zdjęcia),
  bez daty realizacji.


## 0.51.0 — Projekty: wyróżniony projekt firmowy („bank godzin") (2026-09-09)

- Projekt, którego klientem jest nasza własna firma, na liście projektów
  wyróżnia się: delikatny czerwony gradient tła + logo firmy zamiast ikony
  budynku, bez znaczka statusu. Zamiast paska budżetu pokazuje „Godziny firmowe:
  N h" (nowy klucz i18n we wszystkich językach).


## 0.50.8 — Projekty: neutralny komunikat aktywności dla pracownika (2026-09-07)

- Pusta sekcja „Aktywności": instrukcję dodawania widzi tylko edytujący/admin;
  pracownik widzi neutralny komunikat „Brak aktywności na tym projekcie".


## 0.50.7 — Projekty: pracownik widzi łączne godziny w szczegółach (2026-09-07)

- Szczegóły projektu: sekcja „Godziny" pokazuje łączną sumę godzin (wszyscy)
  i pasek postępu vs budżet godzinowy — także dla pracownika bez uprawnień
  (wcześniej widział 0 h, bo liczyło tylko jego własne wpisy).
- Podział na osoby (kto ile godzin) nadal tylko dla `hours_view_all`/admina.
- Pieniądze i budżet w kr bez zmian — widoczne wyłącznie z `finance_view`.


## 0.50.6 — Ogłoszenia: nadawca też je dostaje + wyróżniony wygląd (2026-09-02)

- Ogłoszenie (megafon) trafia teraz także do nadawcy — powiadomienie w
  dzwoneczku i push. Dzwoneczek nadawcy odświeża się od razu po wysłaniu.
- Ogłoszenie w dzwoneczku ma wyróżniony wygląd: lekko czerwone tło (także po
  odczytaniu) i pełny czerwony kafelek ikony megafonu.


## 0.50.5 — Wizualizacje: licznik pod ikoną, pasek na całą szerokość (2026-09-01)

- Lista wizualizacji: licznik wyświetleń jako pill pod ikoną (jak w ofertach),
  a pasek postępu na całą szerokość z % na samym końcu.


## 0.50.4 — Oferty: licznik wyświetleń jako pill pod ikoną (2026-09-01)

- Lista ofert: licznik wyświetleń przeniesiony pod kafelek z ikoną (lewa
  kolumna) i przerobiony na kolorowy „pill" z oczkiem.


## 0.50.3 — Powiadomienia: poprawne pogrubienie pierwszej linii (2026-09-01)

- Dzwoneczek: pogrubiamy pierwszą logiczną linię treści (do znaku nowej linii),
  a nie pierwszą zawiniętą. Wcześniej długie jednolinijkowe powiadomienia (np.
  „Klient otworzył ofertę") rozjeżdżały się — pogrubiał się losowy fragment.


## 0.50.2 — Oferty: licznik wyświetleń obok statusu (2026-09-01)

- Lista ofert: oczko z liczbą wyświetleń przeniesione na górę, obok statusu.


## 0.50.1 — Oferty: wysyłka szkicu z tokenem podglądu zmienia status (2026-09-01)

- Poprawka: gdy szkic oferty miał już token (np. z podglądu), przycisk „Wyślij"
  otwierał tylko udostępnianie i pomijał publikację — status zostawał „Szkic"
  mimo wysłania. Teraz szkic zawsze przechodzi przez publikację (status
  „Wysłana"); ponowne udostępnienie dotyczy tylko ofert już wysłanych.


## 0.50.0 — Stawka godzinowa także dla adminów (2026-08-28)

- Kartę „Stawka godzinowa" widać teraz również na profilu admina (dostępna
  wyłącznie dla adminów). Pozwala rzetelnie liczyć koszty projektów z godzin
  właścicieli — semesterersättning / skatt / narzut liczą się jak u pracowników
  (kalkulacja kosztu jest niezależna od roli). Stawki (pracowników i własne)
  widzą tylko admini — bez zmian w uprawnieniach.
- Domyślnie Mateusz i Tomek: 300 kr/h (od 2026-07-13).


## 0.49.2 — Godziny: „Tydzień N" nad datą w nagłówku (2026-08-28)

- Nawigator tygodnia: „Tydzień 35" w pierwszej linii, a zakres dat od–do
  pod spodem (zamiast jednej długiej linii).


## 0.49.1 — Zespół: podgląd godzin też liczy się jako aktywność (2026-08-28)

- „Ostatnio aktywny" odświeżany również przy podglądzie godzin (nie tylko przy
  ich dodawaniu). Wcześniej osoby z zapisaną sesją, które tylko przeglądały
  godziny, miały datę zatrzymaną na ostatnim logowaniu/wpisie.
- Obecność wyniesiona do wspólnego helpera `pingPresence` (jeden throttling).


## 0.49.0 — Specyfikacje faktur: wyszukiwarka klient/projekt (2026-08-28)

- Nad listą specyfikacji doszła dynamiczna wyszukiwarka — filtruje na żywo
  po nazwie klienta, projektu lub tytule. Widoczna, gdy są jakieś specyfikacje.


## 0.48.3 — Zespół: „ostatnio aktywny" odświeżany przy zmianie strony (2026-08-28)

- Obecność liczona z realnego ruchu w aplikacji: dodany ping przy każdej
  zmianie strony (obok kliknięć/dotyku/powrotu do apki i wejścia do apki).
  Data nadal nie zależy od samego (auto)logowania.


## 0.48.2 — Oferty: lista w nowym stylu (jak wizualizacje) (2026-08-28)

- Lista ofert: ten sam nowoczesny układ karty co wizualizacje — kafelek z
  ikoną modułu, numer, status i wyświetlenia (bez paska postępu).


## 0.48.1 — Wizualizacje: mocniejszy przycisk + lista bez daty dla szkicu (2026-08-28)

- Przycisk „Wizualizacja" na detalach: nieco mocniejsza czerwień.
- Lista: dla wizualizacji ze statusem „Szkic" (bez punktów) nie pokazujemy daty.


## 0.48.0 — Wizualizacje: numeracja, nowa lista, drobne poprawki (2026-08-28)

- Numer wizualizacji (VIZ-2026-001) nadawany automatycznie triggerem
  (migracja 0064, licznik w settings jak przy ofertach) + backfill istniejących.
- Detale: numer i status przeniesione na górny pasek (jak w ofertach).
- Zamienione kolory przycisków: „Wizualizacja" jaśniejszy, „Usuń" pełny czerwony.
- Lista wizualizacji: nowocześniejszy układ karty z ikoną modułu, numerem
  i statusem; pasek postępu przechodzi od czerwonego (0%) do zielonego (100%).


## 0.47.10 — Wizualizacje: avatar autora 20px (2026-08-28)

- Wiersz „Autor": avatar ustawiony na 20px.


## 0.47.9 — Wizualizacje: białe tło kafelków punktów (2026-08-28)

- Kafelki rozbicia punktów (niezrobione/gotowe/skylift): tło z szarego na białe.


## 0.47.8 — Wizualizacje: avatar autora 14px (2026-08-28)

- Wiersz „Autor": avatar ustawiony na 14px (8px było za małe).


## 0.47.7 — Fix: rozmiar avatara autora naprawdę się zmienia (2026-08-28)

- Avatar wspiera `style` inline — rozmiar ustawiany przez klasę Tailwind nie
  działał, bo kolidował z klasą rozmiaru z propa `size` (clsx bez tailwind-merge,
  wygrywała kolejność w CSS). Autor wizualizacji: avatar 8px przez styl inline.


## 0.47.6 — Wizualizacje: avatar autora 8px (2026-08-28)

- Wiersz „Autor" na karcie wizualizacji: avatar zmniejszony do 8px (size-2).


## 0.47.5 — Wizualizacje: dzwoneczek odświeża się od razu po zmianie statusu (2026-08-28)

- Po zmianie statusu punktu powiadomienie (tworzone triggerem) pojawia się w
  dzwoneczku od razu — odświeżamy listę powiadomień zaraz po zapisie, bez
  czekania na cykliczne odpytanie co minutę.


## 0.47.4 — Wizualizacje: avatar autora 12px (2026-08-28)

- Wiersz „Autor" na karcie wizualizacji: avatar zmniejszony do 12px (size-3).


## 0.47.3 — Wizualizacje: jeszcze mniejszy avatar autora (2026-08-28)

- Wiersz „Autor" na karcie wizualizacji: avatar zmniejszony (size-4).


## 0.47.2 — Wizualizacje: powiadomienie też dla zmieniającego status (2026-08-28)

- Powiadomienie o zmianie statusu punktu trafia teraz również do osoby, która
  sama zmieniła status (wcześniej autor zmiany był pomijany). Migracja 0063.


## 0.47.1 — Wizualizacje: mniejszy autor + backfill (2026-08-27)

- Wiersz „Autor": mniejsza czcionka i mniejszy avatar.
- Uzupełniony autor także dla wizualizacji bez logu publikacji.


## 0.47.0 — Wizualizacje: autor, powiadomienia o statusie punktu (2026-08-27)

- Powiadomienia (i push) o zmianie statusu punktu — dla admina oraz osób z
  flagą zarządzania lub pracy na wizualizacjach (poza tym, kto zmienił status).
  Migracja 0062 (trigger + powiadomienie w języku odbiorcy).
- Autor wizualizacji: created_by ustawiane automatycznie przy tworzeniu
  (trigger) + backfill istniejących z logu; karta pokazuje autora z avatarem.
- Kafelek „Skylift" w kolorze neutralnym (szary) zamiast pomarańczowego.


## 0.46.9 — Wizualizacje: odświeżony pasek postępu (2026-08-27)

- Pasek postępu na liście: sleeker, minimalistyczny — zaokrąglony tor, miękki
  zielony gradient, sam procent (zielony przy 100%).


## 0.46.8 — Wizualizacje: mapa odświeża się po ponownym adresie (2026-08-27)

- Naprawiony błąd: przy tworzeniu wizualizacji ponowne wpisanie adresu
  („Znajdź na mapie") przenosi mapę na nową lokalizację (wcześniej zostawała
  na pierwszym adresie).


## 0.46.7 — Wizualizacje: pasek postępu na liście (2026-08-27)

- Na liście wizualizacji minimalny pasek postępu: gotowe punkty / wszystkie
  z procentem (np. 3/4 · 75%).


## 0.46.6 — Wizualizacje: kafelki, badge skyliftu, logo (2026-08-27)

- Karta: dodana łączna liczba punktów pod „Wyświetlenia".
- Kafelki niezrobione/gotowe/skylift: czytelniejsze — kolorowa liczba i górna
  belka w kolorze (bez dziwnej kropki); przy skylifcie wyraźne „S".
- Badge „Kräver skylift" na punkcie: pełny kolorowy badge (pomarańczowy).
- Przycisk „Edytuj wizualizację" → „Edytuj".
- Ekran ładowania: jeszcze większe logo.


## 0.46.5 — Wizualizacje: rozbicie punktów, podgląd, auto-update (2026-08-27)

- Przycisk „Dodaj punkty" na karcie nazywa się teraz „Wizualizacja".
- Karta wizualizacji: rozbicie punktów (niezrobione / gotowe / skylift) w
  ładnych kafelkach z kolorami i licznikami.
- Podgląd/klient: „Klart {data}" w jednym rzędzie ze statusem, po prawej przed X.
- Klient na publicznym linku nie widzi już komunikatu o aktualizacji aplikacji —
  aktualizuje się automatycznie w tle.
- Ekran ładowania: znacznie większe logo.
- Badge skyliftu na punkcie: mniejszy tekst „Kräver skylift".


## 0.46.4 — Wizualizacje: autor na karcie (2026-08-27)

- Karta wizualizacji: pod datą utworzenia wiersz „Autor" z avatarem i imieniem
  i nazwiskiem twórcy (jak avatary w projektach).


## 0.46.3 — Wizualizacje: audyt statusu, spójne zdjęcia, czystszy panel (2026-08-27)

- Audyt punktu: zamiast „Zrobił" pokazuje „Zmienił status na gotowe/niezrobione"
  z kolorem (zielony/czerwony) i ikoną. Znacznik zmiany statusu w obie strony
  (migracja 0061).
- Podgląd/klient: sekcje zdjęć „Före/Efter" w tym samym nowoczesnym stylu co
  w edytorze punktów (pasek z ikoną, jasne tło).
- Panel punktu (klient/podgląd): czytelniejszy nagłówek — X w kółku po prawej,
  status i skylift po lewej, „Klart {data}" w osobnej, wyraźnej linii z ikoną.


## 0.46.2 — Wizualizacje: legenda skyliftu, ładowanie, panel punktu (2026-08-27)

- Legenda: skylift nie jest już czerwony (to atrybut, nie status) — pokazuje
  podział na niezrobione/gotowe (czerwona/zielona liczba). Marker „S" neutralny.
- Ekran ładowania klienta: bez mignięcia nazwy firmy — od razu logo (nazwa tylko
  gdy firma nie ma logo).
- Panel punktu (klient/podgląd): „Klart {data}" przeniesione na górę po prawej,
  przy statusie i skylifcie.


## 0.46.1 — Wizualizacje: dopieszczenie punktów i podglądu (2026-08-27)

- Detale: ikonka oka przy liczbie wyświetleń; „Usuń wizualizację" z delikatnym
  czerwonym tłem.
- Edytor punktów: legenda przeniesiona pod pasek (nie jest już ucięta) i z
  licznikami per status (niezrobione/gotowe/skylift) + suma. Zoom mapy po lewej,
  żeby nie zasłaniała go legenda.
- Sekcje zdjęć (przed/po) z czytelnym nagłówkiem i kolorowym paskiem; przyciski
  zmiany/usuń w równym układzie.
- Audyt punktu: kto utworzył i kto oznaczył jako gotowe — z avatarami (jak w
  projektach) i datą + godziną. Znacznik wykonania ustawiany triggerem (0060).
- Podgląd/klient: belka u góry z nazwą wizualizacji; „skylift" pokazany obok
  statusu z ikoną pojazdu; informacja „Klart {data}" gdy punkt zrobiony.
- Publiczny widok: dłuższy ekran ładowania (logo + spinner widoczne).


## 0.46.0 — Wizualizacje: nowy układ, edytor punktów, podgląd (2026-08-27)

- Widok wizualizacji to teraz karta z informacjami + przyciski (bez mapy).
  Nowy przycisk „Dodaj punkty" otwiera pełnoekranowy edytor punktów.
- Edytor punktów (pełny ekran): pasek u góry z nazwą i cofaniem, legenda
  punktów w rogu (czerwony/zielony/skylift + suma), obszar (czerwony prostokąt)
  widoczny tylko tutaj. Przy punkcie audyt: kto i kiedy go dodał.
- Status punktu: nowoczesny suwak „Niezrobione ↔ Gotowe".
- Punkty na mapie: jednakowy rozmiar, literka „S" dla skyliftu, ładniejszy design.
- Podgląd/widok klienta: pełny ekran mapy bez logo i ramki; ekran ładowania w
  szacie maila (granat + logo + szwedzki tekst); bez czerwonego kwadratu obszaru.
- Publiczny link po szwedzku: /visualisering/ (stary /wizualizacja/ nadal działa).
- Strzałka „← Wizualizacje" na widoku wizualizacji.
- Uprawnienia: pracownik może edytować każdy punkt, ale usuwać tylko własne
  (egzekwowane w RLS — migracja 0059).
- Licznik wyświetleń odświeża się w panelu; powtórne wejście klienta liczy się
  po 30 min (samo odświeżenie w krótkim czasie nie nabija).


## 0.45.6 — Wizualizacje: naprawa tokenu, podgląd, punkty (2026-08-27)

- Naprawiony błąd generowania tokenu (gen_random_bytes / schemat extensions) —
  teraz działają: wysyłka do klienta, kopiowanie linku i podgląd (migracja 0058).
- „Podgląd" otwiera pełnoekranową mapę wewnątrz aplikacji (jak widzi klient),
  bez logo i nagłówka — cała wizualizacja na mapie.
- Podgląd działa też dla szkicu (przed wysłaniem).
- Punkty można dodawać tylko w zaznaczonym obszarze wizualizacji.
- „Oznacz jako gotowe" w kolorze zielonym.
- Punkt wymagający skyliftu ma białą literkę „S" w kropce na mapie.
- „Kopiuj link" i „Podgląd" działają niezawodnie na iPhonie (token nadawany
  z góry, akcja w geście użytkownika — bez blokad Safari).


## 0.45.5 — Wizualizacje: poprawki UX tworzenia (2026-08-27)

- Przycisk zapisu wizualizacji przeniesiony do treści (był pod dolną nawigacją
  i niewidoczny) — teraz da się zapisać nową wizualizację.
- Przycisk cofania „← Wizualizacje" na górze edytora (jak w ofertach).
- Klikane narożniki obszaru pokazują się od razu jako punkty na mapie —
  łatwiej wyznaczyć obszar.
- „Wizualizacje" w menu „Więcej" tuż nad „Ustawieniami".


## 0.45.4 — publikacja (2026-08-27)

- Ponowna publikacja po ustąpieniu zawieszonego wdrożenia GitHub Pages.
  Dowozi moduł Wizualizacje na żywo. Bez zmian funkcjonalnych.


## 0.45.3 — publikacja po odblokowaniu Pages (2026-08-27)

- Ponowny deploy po ręcznym zwolnieniu zawieszonego wdrożenia GitHub Pages.
  Dowozi 0.45.x (moduł Wizualizacje) na żywo. Bez zmian funkcjonalnych.


## 0.45.2 — ponowna publikacja (2026-08-27)

- Ponowny deploy po tym, jak publikacja GitHub Pages zawiesiła się na etapie
  „updating_pages" (timeout infrastruktury GitHub) i blokowała kolejne
  publikacje. Bez zmian funkcjonalnych — dowozi 0.45.x na żywo.


## 0.45.1 — mapa poza precache (lżejsza aktualizacja PWA) (2026-08-27)

- Ciężki chunk mapy (maplibre, ~1 MB) wyłączony z precache Service Workera —
  ładuje się dopiero przy otwarciu wizualizacji. Instalacja i aktualizacja SW
  są lżejsze i szybsze (precache 7,0 → 6,0 MB). Naprawia też przypadek, gdy
  publikacja GitHub Pages przekraczała limit czasu przy większym precache.


## 0.45.0 — nowy moduł „Wizualizacje" (mapa z punktami pracy) (2026-08-27)

- Nowy moduł Wizualizacje: mapa (MapLibre GL + MapTiler, satelita/hybryda) z
  obszarem (bounding box), punktami pracy (opis, „wymaga sprzętu", status
  Niezrobione/Gotowe, zdjęcie przed/po), wysyłką do klienta e-mailem i publicznym
  linkiem (bez logowania, po szwedzku).
- Dwa nowe uprawnienia: `visualizations_manage` (pełny CRUD + wysyłka) oraz
  `visualizations_work` (praca na mapie; usuwa tylko własne punkty — egzekwowane
  w RLS, nie tylko w UI).
- Licznik wyświetleń liczy tylko wejścia klienta przez publiczny link, z
  deduplikacją per sesja (odświeżenie nie nabija). Podgląd wewnętrzny nie liczy.
- Baza: migracja 0057 (tabele `visualizations`, `visualization_points`,
  `visualization_views`; RPC `visualization_publish`/`_public`/`_ensure_token`;
  bucket `visualization-photos`). Reużyte: klienci, projekty, storage zdjęć,
  wysyłka e-mail (RPC send_offer_email), wzorzec publicznego linku.
- Punkt: przełącznik „Skylift" (Tak/Nie) zamiast ogólnego „wymaga sprzętu".
- Klucz MapTiler wkompilowany (publiczny, domenowy) — override przez
  `VITE_MAPTILER_KEY`, deploy nie wymaga sekretu (jak anon key Supabase).


## 0.44.2 — wordmark BFTM jako lekki obrys (2026-08-27)

- Znak „BFTM" w pasku to teraz minimalistyczny tag z obrysem w kolorze marki
  (--color-accent), bez wypełnienia — lżejszy, spójny z resztą interfejsu.


## 0.44.1 — odświeżony wordmark BFTM w górnym pasku (2026-08-27)

- Firmowy znak „BFTM" na pasku to teraz minimalistyczny tag: biały napis na
  czerwieni marki (--color-accent), zaokrąglony, delikatny cień. Nieco większy
  i lepiej wyważony względem tytułu zakładki (np. „Pulpit").


## 0.44.0 — cena od–do dla materiału (jednostka „kr") (2026-08-15)

- Nowa jednostka pozycji oferty „kr": pole staje się kwotą wpisywaną wprost
  (cena netto ukryta, = 1), więc materiał można wycenić widełkowo jako kwota
  od–do (np. 10 000–15 000 kr). Wyświetlanie w edytorze i u klienta pomija
  „× cena", pokazuje samą kwotę / przedział. Bez zmian w bazie.


## 0.43.1 — komentarz oferty: większe pole + podgląd w modalu (2026-08-15)

- Pole komentarza w edytorze oferty większe (7 wierszy) i rozciągane w pionie.
- Usunięta podpowiedź o składni; podgląd formatowania przeniesiony do modalu
  (przycisk pod polem → modal z przyciemnieniem i X do zamknięcia).


## 0.43.0 — pogrubienie w komentarzach oferty (2026-08-15)

- Komentarze i warunki oferty obsługują **pogrubienie** składnią `**tekst**`
  (jak w Discordzie) — na stronie klienta i w podglądzie. W edytorze podpowiedź
  składni + podgląd na żywo pod polem komentarza. Lekki formatter, bez bibliotek.


## 0.42.1 — czytelniejsze widełki na ofercie (2026-08-15)

- Strona publiczna: przy pozycji z widełkami cena i suma są jedno pod drugim
  (długie liczby się nie ucinają). Niebieskie „Uppskattat pris" mniejszą
  czcionką i wyrównane do prawej.


## 0.42.0 — widełki w ofertach (2026-08-15)

- Pozycja oferty może być wyceną widełkową (od–do) zamiast stałej ceny — np.
  robocizna 10–50 tim. Przełącznik w formularzu pozycji + pole „Ilość do".
  Dotyczy materiału i robocizny (nowa kolumna offer_items.quantity_max, migr. 0056).
- Strona publiczna: pozycje i suma pokazują przedział (X – Y), a przy wycenie
  szacunkowej wyraźny komunikat po szwedzku „Uppskattat pris – ej fast pris"
  (löpande räkning, zależne od faktycznej liczby godzin). Oferty bez widełek
  wyświetlają się dokładnie jak dotąd.


## Fix (backend) — niedzielne podsumowanie (2026-08-15)

- Tygodniowe podsumowanie dla adminów nie wychodziło: w 0045 z zapytania INSERT
  wypadła kolumna `type`, przez co funkcja failowała co niedzielę. Przywrócono
  (migracja 0055). Bez zmian w aplikacji — poprawka wyłącznie w bazie.

## 0.41.1 — raport: bez rozbicia na zafakturowane (2026-07-20)

- W raporcie pracowników zafakturowane godziny wliczają się do „zatwierdzonych".
  Podział tylko: zatwierdzone vs niezatwierdzone (usunięty badge „zafakturowane").

## 0.41.0 — mądrzejsze podpowiedzi fakturowania (2026-07-20)

- Podpowiedź „do zafakturowania" liczy teraz POZOSTAŁO = wartość pracy − już
  zafakturowane (faktury ręczne i opłacone też odejmują), zamiast zawsze
  pokazywać całość zatwierdzonych godzin. Fastpris jak dotąd (kwota − zafakt.).
- Klik w podpowiedź otwiera edytowalny formularz (kwota, data, notatka) —
  zamiast sztywnego arkusza z okresem. Pełna kontrola nad każdą fakturą.

## 0.40.4 — logowanie: bez sloganu, większe logo (2026-07-20)

- Usunięty napis „Auktoriserad företagsapp"; logo powiększone (max-h-64).

## 0.40.3 — logowanie: „Kom ihåg mig" do prawej (2026-07-20)

- „Kom ihåg mig" wyrównane do prawej, mniejsza etykieta i checkbox.

## 0.40.2 — logowanie: checkbox + większy slogan (2026-07-20)

- „Kom ihåg mig" jako checkbox (etykieta z lewej, box z prawej), bez szarego
  tła. Slogan odrobinę większy (13px).

## 0.40.1 — dopieszczenie logowania (2026-07-20)

- Slogan w czerwieni logo; ikony w polach login (User) i hasło (Lock);
  „Kom ihåg mig" jako nowoczesny przełącznik (Switch) zamiast checkboxa;
  lżejszy, zaokrąglony przycisk „Logga in" (pill) zamiast ciężkiego gradientu.

## 0.40.0 — nowa strona logowania (2026-07-20)

- Redesign ekranu logowania: watermark z małych logo w tle (jak w aplikacji),
  slogan „Auktoriserad företagsapp" stampowany wielkimi literami, usunięta
  zdublowana nazwa firmy (jest na logo). Formularz w karcie ze szkłem
  (backdrop-blur), nowoczesny przycisk „Logga in →" z gradientem. Całość po
  szwedzku (punkt wejścia do firmowej aplikacji).

## 0.39.2 — badge klientów (2026-07-20)

- Usunięty badge „Omvänd moms" z listy klientów; został tylko ROT
  (klienci prywatni), w tej samej linii co nazwa — jak wcześniej.

## 0.39.1 — poprawki UI + obecność online (2026-07-20)

- Sekcja faktur: ikona faktury zamiast „AI", przycisk „Faktura ›".
- Pulpit: ikona zegara zamiast wschodu słońca przy „nikt dziś nie wpisał".
- Klienci: badge ROT/Omvänd moms w osobnej linii (nie ucinają się przy długiej
  nazwie), z wielkiej litery.
- Zespół: badge „Admin" tylko na własnym koncie (inni adminowie bez oznaczenia).
- „Ostatnio online": dodanie godzin aktualizuje obecność autora niezależnie od
  wersji PWA (trigger, migracja 0054) + backfill istniejących dat.

## 0.39.0 — świeży wygląd sekcji faktur (2026-07-20)

- Sekcja Faktury projektów w jednej spójnej karcie: podpowiedzi „AI" u góry
  (chip z gwiazdką zamiast lampki, delikatny gradient), pod nimi faktury
  pogrupowane statusem — Po terminie / Czeka na płatność / Opłacone, każda
  grupa z nagłówkiem i kolorową kropką. Od razu widać, które czekają.

## 0.38.6 — koszt pod sumą godzin w raporcie (2026-07-20)

- „koszt XXX kr" przeniesiony spod imienia na prawą stronę, pod sumę godzin
  (mały druczek) — czytelniejszy układ wiersza pracownika.

## 0.38.5 — avatary w raporcie pracowników (2026-07-20)

- Raport → zakładka Pracownicy pokazuje zdjęcia profilowe (jak lista Zespołu)
  zamiast generycznej ikony ludzików. report_hours zwraca avatar_path (migr. 0053).

## 0.38.4 — zafakturowane godziny w raporcie (2026-07-20)

- Raport pracowników pokazuje teraz osobną etykietę „{n} h zafakturowane"
  (niebieska). Wcześniej zafakturowane godziny wchodziły w sumę, ale nie miały
  badge'a — wyglądało, jakby „znikały" (np. Petro: 16 h zatw. + 36 h zafakt. = 52 h).

## 0.38.3 — poprawka „wypłata już minęła" przy starym cache (2026-07-20)

- Stary zapamiętany wynik (sprzed 0.38.2) nie miał pola daysLeft → tytuł
  błędnie pokazywał „Wypłata już minęła". Teraz przy braku daysLeft pokazuje
  neutralny „Zbliża się wypłata", a po odświeżeniu poprawny licznik dni.

## 0.38.2 — licznik dni do wypłaty (2026-07-20)

- Przypomnienie o specyfikacjach liczy teraz realne dni do 25. („Do wypłaty
  4 dni", „Dziś wypłata!", „Wypłata już minęła") zamiast sztywnego „5 dni".
  Poprawna odmiana we wszystkich 4 językach.

## 0.38.1 — poprawka powiązania godzin z fakturą (2026-07-20)

- Fakturowanie godzin używa teraz osobnej kolumny work_hours.project_invoice_id
  (stara invoice_batch_id wskazuje inną tabelę — specyfikacje). Bez tej poprawki
  „Faktura za godziny" zwracałaby błąd klucza obcego. Przetestowane end-to-end.
- Migracje 0051–0052.

## 0.38.0 — Faktury projektów w Finansach (2026-07-20)

- Nowa sekcja **Faktury projektów** w Finansach (nad paragonami): wszystkie
  faktury w jednym miejscu — dodawanie, edycja, statusy (czeka / po terminie /
  opłacona), oznaczanie wpłat, kasowanie.
- **Podpowiedzi „do zafakturowania"**: projekty godzinowe z zatwierdzonymi,
  niezafakturowanymi godzinami (suma h × stawka) oraz pozostała kwota fastpris.
- **Faktura za godziny**: wybierasz okres z kalendarza, aplikacja liczy
  zatwierdzone godziny i kwotę na żywo; po utworzeniu faktury godziny dostają
  status „zafakturowane" (widać w dzienniku, nie zafakturujesz ich drugi raz).
- Skasowanie faktury przywraca jej godziny do „zatwierdzone" (trigger w bazie).
- Kafelek na Pulpicie przemianowany na „Nadchodzące wpłaty".
- Migracja 0050 (RPC invoice_project_hours + trigger), i18n ×4.

## 0.37.3 — poprawka „NaN kr" na kafelkach (2026-07-20)

- Stary cache Pulpitu (sprzed 0.37.2) nie ma nowych pól — kafelki pokazują
  „—" do czasu pobrania świeżych danych zamiast „NaN kr".

## 0.37.2 — zysk miesiąca + „czeka na wpłatę" (2026-07-20)

- Pulpit (finanse): kafelek „Zysk miesiąca" liczy jak zakładka Finanse
  (godziny × stawka na żywo − koszty pracy − paragony) — zielony/czerwony.
- Drugi kafelek „Czeka na wpłatę": nieopłacone faktury + niezafakturowane
  fastpris aktywnych projektów — cała kasa, która jeszcze wejdzie.
- Migracja 0049 (finance_month_balance v3).

## 0.37.1 — balans metodą kasową (2026-07-20)

- Balans miesiąca liczy przychód dopiero z faktur OZNACZONYCH JAKO OPŁACONE
  (jak likviditet w Fortnox) — żadnych „papierowych" zysków; koszty pracy
  i paragony dalej na żywo (migracja 0048).
- Rentowność projektów bez zmian — tam widać marżę w trakcie roboty.

## 0.37.0 — balans miesiąca na Pulpicie (2026-07-20)

- Kafelek „Koszty w tym mies." (liczył tylko paragony) zastąpiony „Balansem
  miesiąca" dla admina/flagi finansów: przychody z godzin (projekty godzinowe,
  na żywo) + faktury fastpris wystawione w miesiącu − koszty pracy (stawki
  z narzutami) − paragony. Zielony plus / czerwony minus; tap → Finanse.
- Użytkownicy z samą flagą kosztów dalej widzą kafelek paragonów.
- RPC finance_month_balance (migracja 0047), miesiąc wg czasu szwedzkiego.

## 0.36.3 — avatary bez migotania (2026-07-20)

- Avatary ładują się raz i siedzą w cache (cache-first w service workerze,
  60 dni) — nowe zdjęcie ma nowy adres, więc podmienia się samo.
- Nowe uploady avatarów i zdjęć projektów z rocznym cache przeglądarki
  (pliki niezmienne — timestamp w nazwie).
- Backend: godziny wpisane wstecz liczą się po najstarszej stawce pracownika
  zamiast 0 kr (migracja 0046).

## 0.36.2 — poprawka chipa „Zobacz szczegóły" (2026-07-17)

- Mniejszy chip, w jednym wierszu z datą powiadomienia, wyrównany do prawej.

## 0.36.1 — szlify raportu tygodnia (2026-07-17)

- Powiadomienie z raportem ma przycisk „Zobacz szczegóły" — jasne, że się klika.
- Numer tygodnia (ISO) w tytule i nagłówku raportu („Podsumowanie tygodnia nr 29").
- Przypomnienie o godzinach pomija weekendy (migracja 0044).

## 0.36.0 — automaty i zachęta do push (2026-07-17)

- **Podsumowanie tygodnia** dla adminów: w każdą niedzielę o 20:00 push +
  powiadomienie z raportem (suma godzin, per pracownik, per projekt); tap
  w dzwoneczku otwiera modal z pełnymi szczegółami. Pusty tydzień = brak raportu.
- **Przypomnienie o godzinach**: codziennie o 20:00 pracownicy z włączonym push,
  którzy nie wpisali dziś godzin (i nie mają nieobecności), dostają przypomnienie.
- **Zachęta do push**: po zalogowaniu (raz) eleganckie okno proponujące
  włączenie powiadomień; odrzucenie zapamiętane, push zostaje w Ustawieniach.
- Harmonogramy pg_cron w bazie (migracja 0043), całość w 4 językach.

## 0.35.0 — komplet powiadomień (2026-07-17)

- **Nieobecności**: zgłoszenie nieobecności wysyła powiadomienie (dzwonek + push)
  do adminów i osób z flagą „zarządzanie nieobecnościami" (migracja 0041).
- **Oferty**: gdy klient otworzy ofertę (licznik wyświetleń +1), admini i osoby
  z flagą edycji ofert dostają powiadomienie z numerem oferty i liczbą wyświetleń.
- **Ogłoszenia**: nowy przycisk megafonu w Zespole (admin) — treść trafia do
  całego aktywnego zespołu jako powiadomienie i push, tytuł w języku odbiorcy.
- Nowe typy w dzwoneczku i service workerze (ikony, trasy po tapnięciu).

## 0.34.1 — poprawka licznika na ikonce (2026-07-17)

- Kółeczko pokazywało nieaktualną liczbę, gdy pushe dotarły w złej kolejności —
  teraz service worker przy każdym pushu pobiera z bazy aktualny stan
  (RPC `unread_count_for_endpoint`, migracja 0040); payload zostaje fallbackiem.

## 0.34.0 — licznik na ikonce aplikacji (2026-07-17)

- Czerwone kółeczko z liczbą nieprzeczytanych powiadomień na ikonce aplikacji
  (Badging API; iOS 16.4+ w zainstalowanej PWA, Android/Chrome).
- Badge aktualizuje się przy pushu (service worker) i na żywo w aplikacji
  (dzwoneczek); znika po otwarciu panelu powiadomień.
- Edge Function `push` v2 + trigger `notify_push` przekazują liczbę
  nieprzeczytanych w payloadzie (migracja 0039).

## 0.33.1 — powiadomienia w języku odbiorcy (2026-07-17)

- Język wybrany w Ustawieniach zapisuje się teraz w profilu pracownika,
  a **powiadomienia (dzwoneczek i push) przychodzą w języku odbiorcy** —
  nie w języku osoby, która wykonała akcję. Dotyczy check-listy,
  zatwierdzenia godzin i specyfikacji wypłaty (migracja 0038).


## 0.33.0 — powiadomienia push na telefon (2026-07-17)

- **Ustawienia → Powiadomienia push**: przełącznik włączający powiadomienia
  na tym urządzeniu (działa też na iPhonie dla zainstalowanej PWA).
  Po włączeniu każde powiadomienie z dzwoneczka (nowe zadanie na check-liście,
  specyfikacja wypłaty, akceptacja oferty…) przychodzi też na ekran telefonu.
- Tap w powiadomienie otwiera aplikację na właściwej zakładce.
- Technicznie: własny service worker (Web Push), tabela subskrypcji per
  urządzenie (RLS), trigger w bazie → Edge Function `push` z kluczami VAPID
  (migracja 0037).


## 0.32.0 — usuwanie godzin z dziennika + czysta strona oferty (2026-07-17)

- **Dziennik godzin**: w szczegółach dnia (tap w kratkę) obok ołówka jest teraz
  **kosz** — admin i osoby z uprawnieniem do edycji godzin mogą usunąć wpis
  bezpośrednio z dziennika (z potwierdzeniem).
- **Strony publiczne (oferta / raport)**: klient nie widzi już toastu
  „Dostępna nowa wersja aplikacji" — komunikat aktualizacji pokazuje się tylko
  wewnątrz aplikacji.


## 0.31.1 — tłumaczenie ekranu błędu (2026-07-17)

- Ekran awaryjny („Coś poszło nie tak") również w 4 językach.


## 0.31.0 — cała aplikacja przetłumaczona + produkcja (2026-07-17)

- **Pełne i18n (PL/SV/EN/UK)**: przetłumaczone WSZYSTKIE ekrany — Pulpit,
  Check-lista, Godziny (dziennik/lista/formularze), Nieobecności, Projekty
  (karty, sekcje, mapa), Klienci, Zespół (w tym uprawnienia), Finanse i Koszty,
  Raporty, Oferty (kreator), Wypłaty, Specyfikacje faktury, Profil, Ustawienia,
  Powiadomienia, wszystkie toasty, dialogi i komunikaty błędów. Daty i liczba
  mnoga dopasowują się do języka. Strony klienckie (oferta, raport publiczny,
  PDF-y, e-maile) celowo pozostają po szwedzku.
- **Naprawa dezaktywacji konta** (błąd „character varying = uuid") + nowa opcja
  **„Usuń pracownika"** — trwale kasuje konto z całej aplikacji (godziny,
  nieobecności, stawki, wypłaty, avatar) z mocnym potwierdzeniem.
- **Wyczyszczenie danych do produkcji**: usunięte projekty testowe, godziny,
  klienci, oferty, wypłaty i konta testowe — zostaje tylko konto administratora
  i ustawienia firmy.
- **Bezpieczeństwo (audyt)**: wysyłka maili ofert wymaga teraz uprawnienia do
  ofert; funkcje wewnętrzne odcięte od dostępu anonimowego (publiczne zostają
  tylko strony oferty i raportu z tokenem).
- **Wydajność bazy**: polityki RLS przepisane na `(select auth.uid())`
  (liczone raz na zapytanie) + nowe indeksy pod klucze obce.
- Nowy `CLAUDE.md` — pełna pamięć projektu dla przyszłych sesji rozwoju.


## 0.30.0 — wielojęzyczność: fundament + przełącznik (2026-07-16)

- Nowy system i18n (PL domyślnie + SV, EN, UK). **Wybór języka w Ustawieniach**
  (zapisywany per urządzenie, przełącza też lokalizację dat).
- Pierwsza warstwa przetłumaczona: **dolne menu, „Więcej", tytuły ekranów,
  Ustawienia, ekran logowania, baner instalacji**. Kolejne ekrany — etapami.


## 0.29.2 — przycisk „Instaluj" w banerze (2026-07-16)

- Baner instalacji ma przycisk **„Instaluj"**. Android/Chrome: uruchamia
  natywne okno instalacji (aplikacja sama się instaluje). iOS/Safari: otwiera
  czytelną instrukcję krok-po-kroku (Apple nie udostępnia auto-instalacji).


## 0.29.1 — falowana kreska na pulpicie (2026-07-16)

- Delikatna, falowana kreska oddzielająca sekcje **„Ten tydzień"** i
  **„Check-lista"** na pulpicie.


## 0.29.0 — sugestia instalacji aplikacji na ekran główny (2026-07-16)

- Gdy apka działa w przeglądarce (nie jako zainstalowana PWA), pojawia się
  baner **„Zainstaluj aplikację BFTM"**. Android/Chrome: przycisk „Zainstaluj"
  (natywne okno). iOS/Safari: instrukcja „Udostępnij → Dodaj do ekranu głównego".
  Zamknięcie zapamiętywane na 14 dni; nie pokazuje się w trybie standalone.


## 0.28.6 — pewniejsza ikona na ekranie głównym iOS (2026-07-16)

- Dodana kopia `apple-touch-icon.png` w korzeniu + `sizes="180x180"`, żeby iOS
  na pewno pobierał ikonę BFTM przy „Dodaj do ekranu głównego" (zamiast litery B).


## 0.28.5 — własna domena app.bftm.se (2026-07-16)

- Aplikacja przełączona na własną domenę **https://app.bftm.se** (baza `/`
  zamiast `/bftm/`; ścieżki ikon, manifest start_url/scope, service worker).
- Deploy dodaje plik CNAME (app.bftm.se) do GitHub Pages.
- Uwaga: stary adres `hiowcaheh.github.io/bftm/` przestaje działać.


## 0.28.4 — koniec migającej ikonki kasku przy starcie (2026-07-16)

- Ekran logowania: zamiast migającej ikonki kasku podczas ładowania jest teraz
  delikatny placeholder, a logo firmy pojawia się płynnie (fade-in) gdy się wczyta.


## 0.28.3 — ikona aplikacji: błyszcząca wersja 3D (2026-07-16)

- Ikona aplikacji zmieniona na dostarczoną wersję **3D/glossy** (czerwona
  kafelka z wytłoczonymi literami BF/TM). Przycięta do kafelki i wygenerowana
  w komplecie: favicon, apple-touch-icon, PWA 192/512 + maskable.


## 0.28.2 — nowa ikona aplikacji (BFTM) (2026-07-16)

- Nowa ikona aplikacji: czerwona ceglana ikonka z literami **B/F/T/M** (siatka
  2×2, F nad M, symetrycznie, pogrubione litery) — odrysowana jako wektor.
- Podmieniony komplet: favicon (SVG + PNG), apple-touch-icon, ikony PWA
  192/512 + maskable. Po dodaniu do ekranu głównego pojawi się nowa ikona.


## 0.28.1 — tekstura tła tylko w pustych miejscach (2026-07-16)

- Firmowa tekstura logo jest teraz **za** treścią (nie na wierzchu) — widoczna
  tylko w pustych miejscach strony; karty (Ten tydzień, tabela godzin itd.)
  pozostają czyste i czytelne.


## 0.28.0 — szybkie dodawanie w dzienniku + tekstura logo (2026-07-16)

- **Dziennik godzin** (admin / `hours_edit_all`): klik w **pustą komórkę**
  (pracownik × dzień) otwiera formularz dodawania z już wybranym pracownikiem
  i dniem — szybsze uzupełnianie pustych dni. Komórki z wpisem działają jak
  dotąd (szczegóły + edycja).
- **Tło**: znak wodny wrócił do drobnej tekstury — mnóstwo malutkich logo pod
  kątem, jeszcze mniej widoczne (opacity 3%).

## 0.27.2 — logo w tle faktycznie widoczne (2026-07-16)

- Znak wodny z logo chował się za nieprzezroczystymi kartami (widoczny tylko
  w pustych miejscach). Teraz to subtelna nakładka przy górze (nad treścią,
  pod paskiem i menu, klik przechodzi) — widoczna na każdej stronie od góry.

## 0.27.1 — poprawki check-listy + logo w tle (2026-07-16)

- Usunięty czerwony przycisk **+** (dodawanie godzin) z pulpitu — kolidował z
  przyciskiem check-listy. Godziny dodajesz z zakładki Godziny / karty „dodaj
  dzisiejsze godziny".
- **Powiadomienie (dzwoneczek)** dla wszystkich aktywnych pracowników przy
  dodaniu nowego zadania na **firmowej** check-liście (bez powiadomień przy
  zmianie statusu/usunięciu; migracja 0033).
- **Toasty** (górne) przy dodaniu / odhaczeniu / usunięciu zadania.
- **Logo firmowe w tle** — pojedyncze, przy górze, widoczne na każdej stronie
  (wcześniej ledwo widoczna tekstura tylko na dole pulpitu).

## 0.27.0 — Check-lista na pulpicie (firmowa + prywatna, realtime) (2026-07-16)

- Nowa sekcja **Check-lista** na dole pulpitu (pod „Ten tydzień").
- **Firmowa** (wspólna, główna): każdy aktywny pracownik może dodawać zadania
  (projekt + priorytet + treść), odhaczać i usuwać. Zaznaczone są przekreślone;
  widać kto dodał i kto zamknął.
- **Prywatna**: własna lista pracownika — widoczna tylko dla niego. Zakładka
  Firmowa/Prywatna pojawia się u posiadaczy nowej flagi **`checklist_private`**
  (oraz admina); pozostali widzą samą firmową.
- **Realtime**: dodanie / zmiana statusu / edycja / usunięcie odświeża się na
  żywo u wszystkich (Supabase Realtime; migracja 0032).
- Zabezpieczone RLS: firmową widzą/edytują wszyscy aktywni; prywatną tylko
  właściciel (i tworzyć może tylko z flagą).

## 0.26.2 — przyciski kopiowania i szybkie akcje kontaktu (2026-07-16)

- Karta pracownika: przy e-mailu i telefonie przyciski **napisz / zadzwoń**
  (mailto/tel) oraz **kopiuj** do schowka.
- Szczegóły projektu: przy adresie budowy przycisk **kopiuj adres**.

## 0.26.1 — drobne poprawki UI (2026-07-16)

- Przycisk **„Pobierz"** danych firmy przeniesiony do jednej linii, po prawej
  stronie pola organisationsnummer (akcentowy).
- **Aktywność konta** pracownika: 10 wpisów na stronę + zakładki ze stronami.
- Powiększony napis **BFTM** na górnym pasku.
- Nieco mniejszy dzwoneczek powiadomień (prawy górny róg).
- Pulpit pracownika: ikona na czerwonej karcie „dodaj godziny" zmieniona ze
  słońca na **zegar** (jak w zakładce Godziny).

## 0.26.0 — auto-pobieranie danych firmy po organisationsnummer (2026-07-16)

- W formularzu klienta (typ **Firma**) przycisk **„Pobierz dane firmy"** obok
  organisationsnummer: wpisujesz nr organizacyjny → nazwa i adres wpisują się
  same (dopisujesz tylko e-mail). Źródło: darmowe VIES (VAT) przez VATComply.
- Backend: RPC `lookup_company_by_orgnr` (security definer, rozszerzenie `http`),
  składa szwedzki nr VAT (orgnr + „01"), zabezpieczone prawem edycji klientów
  (migracja 0031). Klient prywatny (personnummer) — bez zmian, ręcznie.

## 0.25.4 — lightbox podglądu, większe logo, stopka +org/www, tygodnie w kalendarzu (2026-07-16)

- **Podgląd PDF jako lightbox**: zamazane (blur) i przyciemnione tło ponad całą
  aplikacją, strony PDF jako karty „jak zdjęcie", pływający przycisk **✕** w rogu,
  zamknięcie też tapnięciem w tło lub Escape. Menu na dole jest wygaszone.
- **Większe logo** w nagłówku PDF (fit 200×96 zamiast 150×70).
- **Stopka PDF**: dodany **Org.nr** i **strona www** (z domeny e-maila) obok
  telefonu i e-maila — w dwóch wyśrodkowanych liniach.
- **Kalendarz w modalu** specyfikacji: kolumna z **numerem tygodnia (ISO)** po
  lewej przy każdym wierszu (opcja `showWeekNumbers` w RangeCalendar).

## 0.25.3 — poprawki podglądu PDF: logo, stopka, modal (2026-07-16)

- **Logo w PDF** ładowane przez `storage.download()` (ten sam kanał co reszta
  Supabase) — wcześniej `fetch` po publicznym URL bywał blokowany i logo się
  nie pokazywało.
- **Stopka PDF** zawiera teraz telefon i e-mail firmy obok nazwy
  (np. „BFTM Fasad & Bygg AB · Tel. … · kontakt@…").
- **Podgląd PDF** jako pełny modal: wyższy z-index (nad dolnym menu), blokada
  przewijania tła, wyraźny przycisk **„✕ Zamknij"** w lewym górnym rogu,
  zamykanie klawiszem Escape.

## 0.25.2 — numery tygodni w PDF specyfikacji (2026-07-16)

- W tabeli PDF wiersze są pogrupowane po **tygodniu ISO** (od poniedziałku),
  a przed każdą grupą jest pasek z numerem tygodnia po lewej („v. 28", „v. 29"…).

## 0.25.1 — podgląd PDF w aplikacji przed wysłaniem (2026-07-16)

- Kliknięcie specyfikacji **otwiera podgląd PDF w aplikacji** (strony renderowane
  przez `pdf.js`, działa też w PWA na iPhonie) — a dopiero na dole jest przycisk
  **„Zapisz / wyślij PDF"**. Wcześniej od razu wyskakiwało okno udostępniania.
- `pdf.js` ładowany leniwie (osobny chunk); worker przez `?worker` (bezpieczny
  typ MIME na GitHub Pages).

## 0.25.0 — Specyfikacje faktury (Faktura underlag) → PDF (2026-07-16)

- Nowa zakładka **Specyfikacje faktury** (menu „Więcej", obok Specyfikacji
  wypłaty). Lista zapisanych specyfikacji; przycisk **+** otwiera modal:
  klient → projekt → **okres wybierany kalendarzem zakresu** (jak przy
  nieobecnościach) → tytuł → **Generuj PDF**.
- **PDF w układzie underlag** (jak wzorzec faktury): logo firmy w lewym górnym
  rogu, po prawej firma + „Underlag för {tytuł} – {projekt}" + okres +
  „Totalt arbetade timmar". Tabela: **ÄTA Namn · Projekt · Datum · Anställd ·
  Arb. h · Anteckning**. Tekst **zawija się**, a wysokość wiersza rośnie — nic
  nie wychodzi za ramkę; tabela poprawnie łamie się między stronami.
- Dane liczone **na żywo** z godzin (RPC `invoice_spec_items`). PDF generowany
  po stronie klienta (`pdfmake`, ładowany leniwie — nie obciąża głównego
  bundla). Zapis/wysyłka przez natywne udostępnianie (iOS: „Zapisz w Plikach").
- Nowa flaga uprawnień **`invoices_manage`** („Specyfikacje faktury") —
  zakładka i dostęp tylko dla admina lub pracownika z tą flagą; zabezpieczone
  RLS + guardem w RPC (migracja 0030).

## 0.24.3 — nieobecności w sekcji Pracownicy (raport z linku) (2026-07-14)

- W udostępnianym raporcie nieobecności są teraz **pod danym pracownikiem,
  pod jego projektami** — wyszczególnione dzień po dniu (data + typ). Zniknęła
  osobna sekcja u góry. Pracownicy z samą nieobecnością (0 h) też się pokazują.

## 0.24.2 — nieobecności: dzień po dniu (link) + w rozwijanym pracowniku (2026-07-14)

- **Raport z linku**: sekcja Nieobecności przeniesiona na górę (przy godzinach)
  i rozbita na **pojedyncze dni** (kto, którego dnia, jaki typ) zamiast okresów.
- **Strona Raporty (w apce)**: przy pracowniku zamiast rzędu badge jest teraz
  zwięzły znacznik „X dni nieobecności", a **szczegóły (każdy typ w osobnej
  linii) pokazują się po rozwinięciu** strzałką, razem z godzinami.

## 0.24.1 — nieobecności także w raporcie z linku (2026-07-14)

- Udostępniany raport (link/snapshot) zawiera teraz sekcję **Nieobecności**:
  kto, w jakim terminie i z jakiego powodu (Semester/VAB/Sjuk…) + ewentualna
  notatka. Snapshot zapisuje je w chwili utworzenia linku (migracja 0029).

## 0.24.0 — klient widoczny dla pracownika + nieobecności w raporcie (2026-07-14)

- **Klient projektu widoczny też dla pracownika** (bez `clients_view`):
  `project_stats` zwraca nazwę i typ klienta (tylko to, nie dane wrażliwe),
  więc na karcie widać klienta, a ikona w tle zmienia się dom/budynek wg typu.
- **Nieobecności w raporcie**: przy każdym pracowniku dni Semester / VAB / Sjuk
  itp. w wybranym miesiącu (nowy agregat `report_absences`, dostęp reports_view).
  Pracownicy z samą nieobecnością (0 h) też się pokazują (migracja 0028).

## 0.23.0 — avatary „dziś na budowie" + zdjęcia przy godzinach (2026-07-13)

- **Karta projektu**: avatary pokazują tylko osoby, które pracowały **dziś**
  na tym projekcie, z podpisem „Dziś" (zamiast wszystkich z historii).
- **Szczegóły projektu → Godziny**: przy każdym pracowniku na liście „kto ile
  przepracował" doszło zdjęcie profilowe (fallback inicjały).

## 0.22.1 — naprawa crashu na Projektach (2026-07-12)

- **Krytyczna poprawka**: lista projektów wywalała aplikację. Agregat
  `project_stats` zwracał `Map`, a cache jest utrwalany w localStorage przez
  JSON — `Map` serializował się do „{}" i po odtworzeniu `.get()` rzucał błąd.
  Zamienione na zwykły obiekt (serializowalny).

## 0.22.0 — avatary, sortowanie, ikona wg klienta, mapa budowy (2026-07-12)

- **Prawdziwe zdjęcia pracowników** na kartach projektów (fallback inicjały);
  `project_stats` zwraca teraz avatary (migracja 0026).
- **Domyślne sortowanie** listy projektów: najpierw aktywne, potem oferty,
  wstrzymane, zakończone, anulowane.
- **Ikona w tle karty zależna od typu klienta**: klient prywatny (ROT) → dom,
  firma → budynek.
- **Karta szczegółów projektu**: podgląd lokalizacji budowy na mapie
  (OpenStreetMap) + przycisk **„Nawiguj do budowy"** otwierający Mapy Apple.

## 0.21.0 — karty projektów z danymi + logo na belce (2026-07-12)

- **Karta projektu**: tekst do lewej, kolorowanie karty wg koloru projektu
  (listwa), duża ikona w kolorze projektu jako półprzezroczyste tło po prawej
  (jak na Pulpicie).
- **Postęp godzin** (przepracowane / limit szacowany) z paskiem oraz
  **awatary pracowników** — dane z nowego agregatu `project_stats` (migracja
  0025, tylko odczyt, bez finansów).
- **Górna belka**: subtelny czerwony napis **BFTM** na środku, na każdej stronie.

## 0.20.1 — karty projektów z monogramem (2026-07-12)

- Zamiast nasyconego kwadratu z ikoną — **monogram** (inicjały projektu w
  jego kolorze na delikatnym tle), styl kontaktów iOS. Nowocześniej i czyściej.

## 0.20.0 — odświeżona zakładka Projekty (2026-07-12)

- **Nowe karty projektów** w stylu Apple: kafelek w kolorze projektu z ikoną,
  status jako kolorowy badge, klient, adres, szacowane godziny i wartość.
- **Pasek podsumowania** na górze: Aktywne / Wartość w toku (lub Oferty) /
  Oferty (lub Zakończone) — mini-kafelki z ikoną w tle, jak na Pulpicie.
- Zmiany wyłącznie wizualne (frontend) — filtry, wyszukiwarka i dane bez zmian.

## 0.19.1 — subtelny znak wodny z logo w tle (2026-07-12)

- Delikatna firmowa tekstura: logo powtórzone pod skosem, ledwo widoczne,
  jako tło całej zalogowanej części aplikacji.

## 0.19.0 — odświeżony Pulpit w stylu Apple (2026-07-12)

- **Kafelki KPI**: duża, półprzezroczysta ikona „w tle" po prawej stronie
  i większa wartość — nowocześniejszy, czystszy wygląd (admin i pracownik).
- Nagłówek sekcji dnia: **„Dzisiaj, {dzień tygodnia} DD/MM"** zamiast
  „Twój dzień".
- Przy „Ten tydzień" badge z numerem tygodnia (**V{nr}**, np. V29).

## 0.18.3 — obecność zapisywana przy logowaniu (trigger) (2026-07-12)

- **Każde logowanie odświeża „ostatnio online"** przez trigger w bazie —
  działa niezależnie od wersji aplikacji (nawet na starym, zcache'owanym
  kodzie). Uzupełniono też daty z historii logowań, więc statusy pojawiły
  się od razu dla wszystkich.
- Karta pracownika bez żadnej aktywności pokazuje „Brak aktywności" zamiast
  pustki.

## 0.18.2 — obecność łapana przy aktywności (2026-07-12)

- „Ostatnio online" zapisuje się przy logowaniu oraz przy realnym ruchu na
  stronie (dotyk/klik/klawisz/powrót do apki), throttling co 60 s. Gdy ktoś
  jest bezczynny, data zostaje na ostatniej aktywności — status jest zgodny
  z prawdą dla każdego pracownika.

## 0.18.1 — status online tylko na karcie pracownika (2026-07-12)

- Badge obecności („Online" / „ostatnio X temu") pokazuje się **tylko po
  wejściu w szczegóły pracownika**, a nie na liście zespołu.

## 0.18.0 — obecność przy każdym członku zespołu (2026-07-12)

- **Status online przy każdym członku** na liście Zespołu (nie tylko na
  karcie): zielony „Online" gdy aktywny w ostatnich 3 min, inaczej „ostatnio
  X temu". Widoczne dla admina i osób z podglądem zespołu.
- Wspólny komponent `OnlineBadge` (lista = karta), wersja kompaktowa na liście.
- Uwaga: żeby czas był aktualny, wszyscy muszą być na 0.17.0+ — dopiero ta
  wersja pinguje obecność (`touch_last_seen`).

## 0.17.0 — podgląd maila + firmowa szata oferty, badge Admin, obecność (2026-07-12)

- **Podgląd maila przed wysłaniem**: klik „Wyślij e-mailem" otwiera podgląd
  1:1 tego, co dostanie klient, z przyciskiem „Wyślij ofertę mailem".
- **Nowa szata maila** zgodna z firmowym wzorem: granatowy nagłówek z logo,
  czerwony pasek „Offert för: …", przycisk „Visa fullständig offert", link
  zapasowy, data ważności, sekcja „Kontakta oss" (Tomasz/Mateusz, e-post,
  webbplats) i granatowa stopka. HTML budowany po stronie aplikacji, więc
  podgląd = wysyłka.
- **Badge „Admin"** zamiast „Właściciel" wszędzie (karta pracownika, menu
  Więcej, mój profil).
- **Obecność online**: naprawiony ping „ostatnio online" (RPC `touch_last_seen`)
  — badge na karcie pracownika wreszcie się zapełnia; widoczny dla admina
  i osób z podglądem zespołu.

## 0.16.1 — poprawka zawieszania „Sprawdź aktualizację" (2026-07-11)

- **„Sprawdź aktualizację" nie kręci się już w nieskończoność**: gdy nowa
  wersja utknęła na etapie instalacji, pętla sprawdzająca ignorowała limit
  czasu. Teraz limit zawsze wygrywa (10 s), a gdy instalacja dokończy się
  później, i tak pojawi się toast „nowa wersja".

## 0.16.0 — wysyłka ofert e-mailem przez Resend (2026-07-11)

- **Wyślij ofertę e-mailem**: przycisk w „Wyślij ofertę" wysyła klientowi
  ładnego HTML-a (branding BFTM, przycisk „Öppna offerten" do publicznej
  strony oferty) — zamiast otwierać aplikację pocztową. Nadawca
  `kontakt@bftm.se`, odpowiedzi trafiają na `mateus@bftm.se`.
- Wysyłkę obsługuje RPC `send_offer_email` (Resend przez rozszerzenie
  `http` w Postgresie). Klucz API leży w serwerowej tabeli `app_secrets`
  (RLS + odebrane granty — czyta go wyłącznie funkcja security-definer),
  więc nie trafia do aplikacji ani do repozytorium (migracje 0021, 0022).

## 0.15.0 — Zespół zamiast Pracowników, obecność online, „zapamiętaj mnie" (2026-07-11)

- **Pulpit pracownika**: sekcja „Ten tydzień" (poniedziałek–niedziela) tak
  samo jak u admina — zamiast „Ostatnie 7 dni". RLS pokazuje pracownikowi
  tylko jego godziny.
- **„Zespół"** zamiast „Pracownicy” — nowa nazwa zakładki w nawigacji i na
  ekranach.
- **Obecność online**: na karcie pracownika badge „Online" (widziany w
  ostatnich 3 min) albo „Ostatnio … temu"; klient pinguje `last_seen_at`
  co minutę i po powrocie do aplikacji (migracja 0020).
- Karta pracownika: usunięty słaby badge „Pracownik"; właściciel oznaczony
  jako „Właściciel".
- **Zarządzanie pracownikiem**: uprawnienie „Specyfikacje wypłaty"
  przeniesione do grupy „Raporty i finanse" z badge **wrażliwe**.
- **Szybsze łapanie aktualizacji**: aplikacja sama odpytuje serwer o nową
  wersję co minutę oraz po każdym powrocie do apki; toast „nowa wersja" ma
  nowocześniejszy przycisk „Odśwież" (wypełniony, z ikoną).
- **Logowanie**: checkbox „Zapamiętaj mnie" — wyłączony wylogowuje po
  zamknięciu aplikacji (sesja w `sessionStorage` zamiast `localStorage`).
- Konto właściciela: wyświetlany e-mail zmieniony na **mateus@bftm.se**
  (login „admin" nadal działa).

## 0.14.0 — zdjęcia profilowe, filtry specyfikacji, licznik wyświetleń ofert (2026-07-11)

- **Zdjęcie profilowe**: w „Mój profil" wgrywasz avatar (aparat/galeria);
  pokazuje się wszędzie — menu Więcej, lista i karta pracownika. Można też
  edytować własne imię i nazwisko. Publiczny bucket `avatars`, RLS: własny
  avatar / admin (migracja 0021).
- Konto właściciela: „Administrator" zmienione na **Mateusz Owczarek**.
- **Specyfikacje wypłaty**: dla zarządzającego filtry miesiąca i roku
  (obok filtra pracownika).
- **Oferty**: ikona oka z licznikiem wyświetleń — na karcie oferty (pod
  statusem) i w pasku „Otwarta przez klienta".

## 0.13.0 — specyfikacje: podgląd, udostępnianie, uprawnienie, przypomnienie (2026-07-11)

- **Podgląd przed wysłaniem**: wgrywając specyfikację widać miniaturę
  (zdjęcie) lub nazwę pliku (PDF), żeby nie wysłać do złej osoby.
- **Zapisz / udostępnij**: przy podglądzie specyfikacji przycisk otwiera
  systemowe menu iOS (Zapisz w Plikach / Zdjęcia / wyślij dalej).
- **Uprawnienie „Specyfikacje wypłaty"** (`payslips_manage`): możesz
  wyznaczyć pracownika do wgrywania lönespec — widzi też swoje własne
  (migracja 0020).
- **Powiadomienie** po polsku („specyfikacja wypłaty"); tapnięcie
  przenosi do widoku specyfikacji.
- **Pulpit**: kafel specyfikacji zniknął u zarządzających — zamiast niego
  od **20. dnia miesiąca** pojawia się przypomnienie „Zostało 5 dni do
  wypłat — uzupełnij specyfikacje za {poprzedni miesiąc}" (znika, gdy
  wszyscy pracownicy mają już wgrane); pracownik ma skrót do własnych.
- **„Ten tydzień"** zamiast „Ostatnie wpisy" na pulpicie widoku ogólnego —
  pon–ndz bieżącego tygodnia z sumą godzin, dzisiejszy dzień wyróżniony.

## 0.12.0 — Specyfikacje wypłaty (lönespec) + dzwoniący budzik (2026-07-11)

- **Specyfikacje wypłaty**: nowy moduł (Więcej + belka na Pulpicie).
  Właściciel wgrywa lönespec (PDF lub zdjęcie) per pracownik i miesiąc,
  pracownik widzi wyłącznie swoje. Podgląd pełnoekranowy (zdjęcie inline,
  PDF do otwarcia/pobrania), podmiana i usuwanie. Po wysłaniu pracownik
  dostaje powiadomienie „Twoja lönespec za … jest dostępna". Prywatny
  bucket `payslips`, RLS: pracownik-własne / admin-wszystkie (migracja 0019).
- **Pulpit**: pozioma belka „Specyfikacje wypłaty" pod kaflami (admin
  i pracownik); ikona budzika w „Czekają na zatwierdzenie" teraz dzwoni
  (animacja), żeby przycisk rzucał się w oczy.

## 0.11.0 — Etap 9: Pulpit finalny + offline; poprawki raportu (2026-07-11)

- **Raport**: box **„Zysk w tym miesiącu"** (do fakturowania − koszt pracy −
  paragony) pod górnymi kaflami; „niezatwierdzone" zamiast „szkic";
  „Otwórz podgląd" jako czytelny przycisk (nie zlewa się z tłem);
  X do zamknięcia podglądu raportu w aplikacji (?podglad=1). RPC
  report_hours zwraca teraz sumę paragonów okresu (migracja 0018).
- **Pulpit**: kafel „Nieopłacone faktury" z prawdziwych danych (suma
  niezapłaconych faktur, tylko finance_view) — zastępuje demo „Wartość
  w toku".
- **Tryb offline**: pasek „Brak połączenia — pokazujemy ostatnie dane"
  gdy telefon traci sieć; aplikacja działa dalej na zapisanym cache
  (TanStack Query persist). PWA: manifest, theme-color, ikony maskable,
  meta Apple — komplet.

## 0.10.1 — raport: porównanie miesięcy + udostępnianie linkiem (2026-07-11)

- Pod „Godziny w miesiącu" **porównanie z poprzednim miesiącem**
  (np. „+12 h vs 29 h w zeszłym", zielono/czerwono).
- **Udostępnij raport linkiem** (jak oferty): generujesz link, otwiera się
  bez logowania w szacie firmy (granatowy nagłówek z logo, godziny,
  do fakturowania, pracownicy z rozbiciem, projekty). Dane zamrożone
  w momencie utworzenia; przełącznik „Dołącz kwoty" (można udostępnić
  same godziny bez stawek). Migracja 0017 (tabela report_shares, RPC
  security definer; strona publiczna czyta tylko po tokenie).

## 0.10.0 — Etap 8: Raporty (2026-07-11)

- **Moduł Raporty**: zestawienie godzin miesiąca (nawigacja strzałkami).
- **Zakładka Pracownicy**: suma godzin per pracownik z rozbiciem na projekty
  (rozwijane), statusy (zatwierdzone/szkic), koszt pracy przy finance_view —
  gotowe pod wypłaty.
- **Zakładka Projekty**: godziny per projekt, liczba pracowników, stawka
  klienta i **wartość do fakturowania** (godziny × stawka) przy finance_view.
- Nagłówek z sumą godzin i sumą „Do fakturowania" (+ koszt pracy).
- **Udostępnij / kopiuj raport**: gotowy tekst zestawienia (share lub schowek).
- Kwoty liczone w RPC `report_hours` (security definer): stawki pracowników
  nie opuszczają bazy; dostęp reports_view lub finance_view (migracja 0016).

## 0.9.6 — więcej ikon + czystszy hero oferty (2026-07-11)

- Rejestr ikon usług rozszerzony do ~75 pozycji, w tym **murowanie**
  (BrickWall), kilof, łopata, wiertarka, spoiny, farby, natrysk itd.
- Strona oferty: usunięta pastylka z numerem oferty w hero (numer jest
  niżej w „Offertnummer") i slogan pod logo — czystszy nagłówek.

## 0.9.5 — usługi z wyborem ikon + modal Avböj + opis firmy od właściciela (2026-07-11)

- **Usługi w Ustawieniach jako lista**: każda w osobnym wierszu, z wyborem
  ikonki z pełnego rejestru ~36 ikon aplikacji (tap w ikonkę → siatka),
  dodawanie i usuwanie pozycji; koniec wpisywania po przecinku.
- **„Avböj offerten" w modalu**: pole na wiadomość wyskakuje w oknie na
  środku ekranu (jak potwierdzenie akceptacji), nie w treści strony.
- Opis „Om BFTM" podmieniony na tekst właściciela (edytowalny dalej
  w Ustawieniach); plakietki F-skatt/Försäkrade znów obok siebie.
- Usunięte myślniki „—" z tekstów widocznych dla klienta.

## 0.9.4 — podgląd szkicu + kontakty imienne + specyfikacja v3 (2026-07-10)

- **Podgląd przed wysłaniem**: „Podgląd oferty klienta" dostępny od razu po
  zapisaniu szkicu (token bez zmiany statusu, migracja 0015); na podglądzie
  szkicu żółty pasek „Förhandsvisning — offerten är inte skickad än".
- **„Bra att veta" dopisuje zdania**: gdy w polu jest sama liczba, klient
  widzi pełny tekst („5" → „5 års garanti på utfört arbete", „550" →
  „ÄTA-arbeten debiteras 550 kr/tim…", dojazd → „…kr per arbetsdag").
- **Specyfikacja v3**: bez kółek z numerami — mała etykieta ARBETE (czerwona)
  / MATERIAL (szara) nad opisem, pod spodem ilość × cena i kwota.
- **Dwa telefony z imionami**: Tomasz 079-031 08 27 i Mateusz 072-852 55 21
  na stronie oferty; edycja w Ustawienia → Firma (Kontakt 1/2).
- Usługi: Tätskikt zamiast Målning; nowy, ludzki opis firmy po szwedzku
  (edytowalny); plakietki F-skatt/Försäkrade jedna pod drugą.

## 0.9.3 — pola informacyjne oferty + strona premium v2 (2026-07-10)

- **Nowe pola oferty** (jak w starym systemie): gwarancja (garanti), prace
  dodatkowe (ÄTA-arbeten), dojazd (reseräkning), termin płatności (dni),
  komentarze dla klienta — karta „Informacje dla klienta" w edytorze,
  na stronie klienta sekcja **„Bra att veta"** z ikonami (migracja 0014).
- **Podgląd z aplikacji**: przycisk X do zamknięcia i **nie nabija licznika
  wyświetleń** — licznik rośnie tylko z linku klienta.
- **Akceptacja z potwierdzeniem**: tap w „Acceptera offerten" otwiera modal
  „Är du säker?" z kwotą — koniec przypadkowych akceptacji.
- **Om oss po ludzku**: opis firmy i lista usług (z ikonkami) edytowalne
  w Ustawienia → Firma — nic nie jest zaszyte w kodzie.
- Logo w hero jeszcze większe; specyfikacja przestronniejsza (opis osobno,
  ilość×cena i kwota w osobnej linii, plakietka „arbete").

## 0.9.2 — strona oferty w wersji premium (2026-07-10)

- Publiczna strona oferty przeprojektowana w stylu prezentacji produktów:
  duże logo na granatowym hero z poświatą i animowanym wejściem, pastylka
  z numerem, wielki tytuł, „Förberedd för {klient}".
- Płynne animacje: sekcje wjeżdżają przy przewijaniu (IntersectionObserver),
  kwota „Att betala" nabija się licznikiem na granatowym pasie.
- Numerowana specyfikacja, karty z miękkimi cieniami, czerwona wstęga marki.
- Przyklejony dolny pasek „Acceptera offerten" z rozmyciem tła (safe-area).
- Sekcja „Om firmie": opis firmy, adres, telefon, e-mail, www + plakietki
  „Godkänd för F-skatt" i „Försäkrade arbeten"; stopka z org.nr/momsreg.

## 0.9.1 — naprawa „Wyślij klientowi" + czytelne przełączniki + licznik wyświetleń (2026-07-10)

- **Naprawione „Wyślij klientowi"**: generator tokenów (pgcrypto) żyje
  w schemacie extensions, a funkcja publikacji go nie widziała — migracja
  0013 naprawia ścieżkę; publikacja przetestowana na bazie.
- **Przełączniki mają wreszcie etykiety**: komponent Switch renderował
  opis tylko dla czytników ekranu. Sekcja „Podatki i odliczenia" i pozycja
  oferty tłumaczą teraz ludzkim językiem, co robi każdy suwak.
- **Licznik wyświetleń oferty**: każde otwarcie linku zliczane; edytor
  pokazuje „Otwarta przez klienta X razy (pierwszy raz …)", lista „otwarta
  X razy".
- Pola rozmiarów w karcie pracownika: schludny focus (ring w kolorze
  akcentu zamiast łamanego obrysu systemowego).

## 0.9.0 — Etap 7: Oferty z publicznym linkiem dla klienta (2026-07-10)

- **Kreator ofert**: tytuł, klient (ROT/omvänd byggmoms podpowiadane z karty
  klienta), pozycje (ilość × cena, jednostka, moms, flaga robocizny), sumy
  na żywo z ROT-avdrag (30%, limit 50 000 kr/os. — z ustawień), numeracja
  OF-2026-NNN z licznika, statusy Szkic/Wysłana/Zaakceptowana/Odrzucona.
- **Publiczna strona oferty** pod niezgadywalnym tokenem — po szwedzku,
  w szacie firmowej jak dotychczasowy system bftm.se (granatowy nagłówek
  z logo i sloganem, czerwony pasek „Offert för:", specyfikacja, sumy
  z moms/ROT, „Kontakta oss", stopka z org.nr/F-skatt). Klient może
  **zaakceptować lub odrzucić** ofertę (z komentarzem) — właściciele
  dostają powiadomienie w aplikacji; widać też, kiedy klient otworzył link.
- **Udostępnianie**: kopiuj link / natywne „Udostępnij" / e-mail po szwedzku
  z gotową treścią (jak z obecnego systemu) i linkiem.
- Bezpieczeństwo: klient niczego nie czyta z tabel — wyłącznie RPC
  security definer po tokenie (migracja 0012); szkice niedostępne publicznie.

## 0.8.4 — podgląd zdjęć: swipe między zdjęciami + dialog na wierzchu (2026-07-10)

- Pełnoekranowy podgląd zdjęcia: swipe lewo/prawo przegląda zdjęcia projektu
  (z licznikiem „3 / 12") i nie przełącza już zakładek aplikacji.
- Dialog „Usunąć zdjęcie?" wyświetla się nad pełnoekranowym podglądem,
  a nie pod nim (podniesiony z-index wszystkich dialogów potwierdzenia).

## 0.8.3 — koszt pracy zgodny z lönespecifikation (2026-07-10)

- Koszt godziny liczony **jak na wypłacie**: brutto + arbetsgivaravgifter
  (×1,3142). Zweryfikowane na realnej specyfikacji: 170 h × 210 kr →
  46 917 kr kosztu (payslip: 47 250 — różnica to AGA od förmån, których
  aplikacja nie śledzi). Migracja 0011.
- Semesterersättning przestało być doliczane do każdej godziny — pracownicy
  mają semesterdagar, urlop kosztuje przy odbiorze. Nowy przełącznik
  w Ustawieniach → Finanse: „Doliczaj rezerwę urlopową do kosztu godziny"
  (pełny koszt ekonomiczny, np. do kalkulacji ofert) — domyślnie wyłączony.

## 0.8.2 — Ustawienia → Finanse: narzuty pracodawcy (2026-07-10)

- Nowa sekcja **Finanse — koszt pracodawcy** w Ustawieniach (tylko
  właściciel): arbetsgivaravgifter %, semesterersättning %, dodatkowy
  narzut firmy % — z podglądem na żywo mnożnika i przykładem
  („stawka 200 kr/h → X kr/h"). Zapis od razu przelicza raporty Finanse.

## 0.8.1 — fakturowanie etapami + rozmiary w karcie pracownika (2026-07-10)

- **Wiele faktur na projekt** (fakturowanie etapami): każda faktura z kwotą,
  opisem etapu, datą wysłania, terminem i datą opłacenia; lista w sekcji
  „Finanse projektu" z dodawaniem/edycją/oznaczaniem opłaconych/usuwaniem;
  linia „Zafakturowane X z Y". Raport Finanse sumuje wszystkie faktury
  (czeka na płatność / opłacone w okresie); tabela project_invoices
  z RLS finance_view (migracja 0010, dane z 0008 przeniesione).
- Karta pracownika (właściciel): personnummer i **rozmiary robocze**
  (koszulka/spodnie/buty) widoczne i edytowalne — to samo, co pracownik
  uzupełnia w swoim profilu.

## 0.8.0 — Finanse na żywo + Mój profil + poprawki UI (2026-07-10)

- **Zakładka Finanse** (dawne Koszty): zysk okresu na żywo (wypracowane −
  koszty), kafle Wypracowane / Koszty / Czeka na płatność / Opłacone,
  wykres słupkowy przychód vs koszty (tydzień: dni, miesiąc: tygodnie ISO),
  donut struktury kosztów wg projektów, lista rentowności projektów.
  Paragony przeniesione na podstronę Finanse → Paragony (nic nie zginęło).
- **Koszt pracy = pełny koszt pracodawcy**: stawka × narzuty z Ustawień
  (arbetsgivaravgift 31,42% + semesterersättning 12% — edytowalne). Kwoty
  liczone w bazie (RPC security definer) — stawki pracowników nie opuszczają
  serwera; dostęp wymaga uprawnienia finance_view (migracja 0008).
- **Fakturowanie projektu**: „Faktura wysłana" (kwota, data, termin +30 dni)
  → „Opłacona" (data wpływu); statusy widoczne w Finansach i na karcie
  projektu razem z żywym rozliczeniem wartość/koszty/zostaje.
- **Mój profil**: tap w swoje nazwisko w menu Więcej → telefon, personnummer
  i rozmiary robocze (koszulka/spodnie/buty) do samodzielnego uzupełnienia
  (migracja 0009 — każdy widzi wyłącznie własne dane).
- Rola „admin" prezentowana jako **Właściciel**; pracownik widzi w menu swój
  e-mail zamiast etykiety „Pracownik".
- Powiadomienie o zatwierdzonych godzinach w czytelnych liniach (tydzień /
  daty / suma godzin).
- Plus (FAB) już nie „skacze" przy przełączaniu zakładek — przypięty na
  sztywno w prawym dolnym rogu.
- Usunięte instruktażowe opisy przy pustych sekcjach karty projektu.

## 0.7.0 — Etap 6: Koszty + Prace dodatkowe + Zdjęcia (2026-07-09)

- Moduł Koszty: nawigacja miesiącami z sumą, chipsy kategorii (Materiały/
  Sprzęt/Paliwo/Podwykonawca/Inne), filtr projektu, autouzupełnianie
  netto ↔ VAT ↔ brutto, zdjęcie paragonu z aparatu (kompresja do ~1600 px,
  prywatny bucket, podgląd przez podpisany URL), edycja/usuwanie wg uprawnień.
- Prace dodatkowe na karcie projektu: statusy Zaproponowana/Zaakceptowana/
  Odrzucona/Rozliczona, suma zaakceptowanych (finance_view), CRUD w sheet.
- Zdjęcia projektu: siatka 3 kolumny, multi-upload z kompresją, podgląd
  pełnoekranowy z usuwaniem (autor lub admin).
- Karta projektu: sekcja Koszty (suma brutto + rozbicie wg kategorii,
  szybkie dodawanie z przypiętym projektem).
- Pulpit: kafel „Koszty w tym miesiącu" liczy prawdziwe dane.

## 0.6.1 — stały górny pasek + personnummer + płynne przejścia (2026-07-09)

- Stały górny pasek na każdej zakładce: tytuł strony + dzwoneczek powiadomień
  (przypięty, nie przewija się z treścią); usunięte zdublowane nagłówki stron.
- Personnummer pracownika: pole przy tworzeniu konta i edytowalne w profilu;
  przechowywany w osobnej tabeli z RLS tylko-dla-admina (migracja 0007).
- Powiadomienia z ikonami wg typu (zatwierdzone godziny — zielony check,
  nieobecność, ogłoszenie, info).
- Płynne przejścia między zakładkami: lekki swipe (24 px) działa na całym
  ekranie, strona wjeżdża z animacją z właściwej strony (także przy tapnięciu
  w dolny pasek).

## 0.6.0 — system powiadomień + pulpit 2.0 (2026-07-09)

- **Powiadomienia**: dzwoneczek w prawym górnym rogu z czerwonym licznikiem
  nieodczytanych; panel wysuwany z listą; otwarcie oznacza jako przeczytane.
  Pierwszy typ: „Twoje godziny za okres … zostały zatwierdzone (X h)" przy
  zatwierdzaniu godzin (migracja 0006, RLS: odbiorca widzi swoje).
- Pulpit admina: pomarańczowy blok „Czekają na zatwierdzenie" (liczba wpisów
  + suma godzin, tap prowadzi do dziennika).
- Pulpit pracownika: nowoczesna karta powitalna z gradientem i przyciskiem
  „Dodaj dzisiejsze godziny"; sekcja „Ostatnie 7 dni" — każdy dzień pod sobą
  z sumą i projektami (puste dni wyszarzone).
- „Duplikuj na dziś": otwiera formularz nowego wpisu wypełniony jak wzór
  (projekt, aktywność, godziny, opis) z dzisiejszą datą — do edycji przed
  zapisem (koniec błędu duplikatu przy starym Duplikuj).

## 0.5.4 — poprawki z testów dziennika (2026-07-09)

- Status „Szkic" przemianowany na „Niezatwierdzone" (badge przy każdym wpisie
  na liście i w szczegółach dnia).
- Nagłówek kolumny sum w dzienniku: „Suma" zamiast „Σ".
- Edycja zatwierdzonego/rozliczonego dnia poprzedzona ostrzeżeniem
  „Dzień już zatwierdzony — edytować mimo to?".
- Modal zatwierdzania: suma godzin pracownika + każdy dzień z osobna
  + dni nieobecności wg typu (przewijana lista).
- Pulpit pracownika: sekcja „Twój dzień" z własnymi wpisami i przyciskiem
  dodania godzin (zamiast „Nikt jeszcze nie wpisał…").
- Pracownik przy zatwierdzonym wpisie widzi komunikat „Nie możesz edytować
  dni, które zostały już zatwierdzone do wypłaty".
- Rozliczenie projektu (timmar/fast pris + stawki) ukryte przed osobami
  bez uprawnienia finansowego.
- Usunięte stare wpisy godzin bez przypisanej aktywności (baza).

## 0.5.3 — dopracowanie dziennika i aktualizacji (2026-07-09)

- „Sprawdź aktualizację" działa naprawdę: aktywnie pyta serwer o nową wersję;
  jeśli jest — modal z przyciskiem „Zainstaluj i odśwież"; jeśli nie — komunikat
  o aktualnej wersji.
- Przewijanie siatki dziennika nie przełącza już zakładek aplikacji.
- Zatwierdzanie godzin z modalem podsumowania: pracownik → godziny + dni
  nieobecności wg typu w okresie, dopiero potem zatwierdzenie.
- Komórki dziennika: czerwone = szkice, zielone = zatwierdzone do wypłaty
  (+ legenda pod siatką).
- Szczegóły dnia w dzienniku: edycja wpisu ołówkiem wprost z komórki;
  nieobecność jako czytelna karta w kolorze typu (zamiast szarego badge'a).

## 0.5.2 — aktywności projektów + poprawki UX (2026-07-09)

- **Aktywności projektów**: na karcie projektu sekcja Aktywności (np. etapy,
  usługi); pracownik przy dodawaniu godzin wybiera projekt → aktywność
  (wymagana, gdy projekt jakieś ma); admin widzi podsumowanie „kto co robił
  i ile godzin" per aktywność; aktywność widoczna na listach i w dzienniku.
  Unikalność wpisu dnia rozszerzona o aktywność (migracja 0005).
- Ikona projektów zmieniona z kasku na domek w całej aplikacji.
- Jeszcze czulszy swipe między zakładkami (28 px, lekki gest).
- E-mail klienta wyeksponowany w formularzu z podpowiedzią (wysyłka ofert
  i wizualizacji w przyszłych etapach).
- Kalendarz zakresu nieobecności, numer tygodnia, naprawa pustych list —
  patrz 0.5.1 (hotfix wdrożony wcześniej tego dnia).

## 0.5.0 — Etap 5: Godziny + Dziennik + Nieobecności (2026-07-09)

- Dodawanie godzin: sheet ze stepperem ±0,5 h, skróty Dziś/Wczoraj, ostatnio
  używane projekty na górze listy, „Zapisz i dodaj kolejny"; admin wpisuje
  za dowolnego pracownika.
- Dziennik: siatka pracownicy × dni (tydzień/miesiąc, nawigacja okresów),
  sumy dzienne i na pracownika, kolorowe oznaczenia nieobecności, tap w
  komórkę → szczegóły dnia; filtr projektu.
- Lista wpisów pogrupowana po dniach z akcjami edytuj/duplikuj/usuń wg
  uprawnień; wpisy rozliczone chronione.
- Zatwierdzanie szkiców z okresu jednym przyciskiem (hours_approve).
- Nieobecności: zgłaszanie zakresu (chorobowe/urlop/bezpłatny/VAB/inne),
  lista okresu, ostrzeżenia o kolizji godzin z nieobecnością (w obie strony).
- Pulpit: prawdziwe KPI godzin miesiąca, sekcja „Dziś w pracy" (kto wpisał
  godziny, kto nieobecny), ostatnie 5 wpisów, FAB dodaje godziny.
- Karta projektu: sekcja Godziny — suma, pasek postępu vs budżet (czerwony
  po przekroczeniu), podział na pracowników, szybkie dodawanie.
- Projekty: etykiety rozliczeń Timmar / Fast pris / Mieszane, 16 kolorów.

## 0.4.0 — Etap 4: Klienci + Projekty (2026-07-09)

- Moduł Klienci: lista z wyszukiwarką i badge'ami (Firma/Prywatny, omvänd
  byggmoms, ROT), karta klienta z danymi kontaktowymi i projektami,
  CRUD w sheetach z sensownymi domyślnymi dla Szwecji.
- Moduł Projekty: lista kart z paskiem koloru i segmentami statusów
  (Aktywny/Oferta/Wstrzymany/Zakończony/Anulowany + liczniki), wyszukiwarka,
  formularz (klient, typ rozliczenia, stawka/ryczałt, budżet godzin, daty,
  kolor, opis), szczegóły z akcjami: edytuj, zmień status, usuń.
- Kolumny finansowe (stawka, ryczałt) nie trafiają nawet do zapytań
  użytkowników bez finance_view — filtrowanie w warstwie api.ts.
- Pulpit: kafel „Aktywne projekty" liczy prawdziwe dane; pozostałe KPI
  oznaczone „wkrótce".
- Poprawki: log logowań na zdarzeniu SIGNED_IN (wcześniej RLS po cichu
  odrzucał wpis), czulszy swipe między zakładkami (40 px).

## 0.3.0 — Etap 3: Pracownicy i uprawnienia (2026-07-09)

- Moduł Pracownicy: lista z wyszukiwarką, dodawanie kont (hasło tymczasowe
  pokazywane JEDEN raz z przyciskiem kopiuj), profil pracownika.
- Panel uprawnień: 18 flag pogrupowanych, z polskimi opisami i oznaczeniem
  danych wrażliwych; zapis natychmiastowy.
- Reset hasła przez admina (nowe hasło tymczasowe + wymuszenie zmiany +
  unieważnienie sesji), dezaktywacja/reaktywacja konta (ban w Auth).
- Stawka godzinowa z historią (valid_from) — tylko admin.
- Dziennik aktywności konta: logowania i operacje administracyjne
  (utworzenie, resety, dezaktywacje) — widoczny dla admina.
- Nawigacja (dolny pasek, menu Więcej) i trasy filtrowane uprawnieniami.
- Migracja 0003: funkcje RPC admin_create_employee / admin_reset_password /
  admin_set_active (security definer, twardy warunek is_admin).
- Wymuszona zmiana hasła przy pierwszym logowaniu obowiązuje też pracowników
  (ten sam mechanizm co u admina — nie do ominięcia).

## 0.2.1 — poprawki UX po testach na telefonie (2026-07-08)

- Szare tło aplikacji (#F2F2F5) — białe karty wyraźnie odcinają się od tła.
- „Więcej" jako nowoczesne slide-in menu z prawej (gest zamykania) zamiast
  osobnej strony.
- Swipe w lewo/prawo przełącza sąsiednie zakładki dolnej nawigacji.
- Niższa dolna belka nawigacji — mniej pustej przestrzeni.
- Duże logo firmy na całej szerokości ekranu logowania.
- Slogan firmy pod nazwą na ekranie logowania — edytowalny w Ustawienia → Firma.

## 0.2.0 — Etap 2: Supabase + Auth (2026-07-08)

- Backend BFTM: migracja 0001 (14 tabel, funkcje is_admin/has_perm, RLS na
  wszystkich tabelach, buckets logos/receipts/project-photos, seed settings ze
  zweryfikowanymi stawkami 2026) + migracja 0002 (hardening funkcji i storage).
- Konto administratora z hasłem startowym i wymuszoną zmianą przy pierwszym
  logowaniu; mapowanie loginu „admin" na e-mail administratora.
- Prawdziwe logowanie Supabase Auth (SessionProvider, guard tras, wylogowanie
  z czyszczeniem cache, polskie komunikaty błędów); usunięta atrapa z Etapu 1.
- Ustawienia: sekcja Firma (dane firmy, upload logo — widoczne na ekranie
  logowania), Moje konto (zmiana hasła), Sprawdź aktualizację.
- Ręcznie utrzymywane typy bazy `src/types/database.ts`; Edge Functions
  bootstrap-admin / create-employee / reset-employee-password w repo.

## 0.1.0 — Etap 1: Fundament (2026-07-08)

- Scaffold Vite + React + TypeScript (strict) + Tailwind CSS v4 z design tokens
  (#CC0000, skala 13–30, radius 16/10, cienie kart).
- Biblioteka komponentów UI: Button, Card, Input/Textarea, Select, DateField,
  NumberStepper, Badge, Tabs, ListRow/ListGroup, EmptyState, Skeleton, Toast, FAB,
  Avatar, SegmentedControl, SearchBar, Chips, Sheet (gest przeciągnięcia), ConfirmDialog.
- Rejestr modułów + HashRouter + AppLayout z dolną nawigacją (Pulpit • Projekty •
  Godziny • Oferty • Więcej) i ekranem „Więcej".
- Atrapa ekranu logowania (prawdziwe Supabase Auth w Etapie 2), guard tras, Error Boundary.
- TanStack Query z persystencją cache do localStorage (fundament „zero ładowania").
- PWA: manifest, ikony (generator `scripts/generate-icons.mjs`), service worker
  z promptem aktualizacji, strategie cache dla Supabase REST/Storage.
- Workflow deploy na GitHub Pages (`.github/workflows/deploy.yml`).
- Dokumentacja: README, docs/ARCHITECTURE.md, docs/MODULES.md.
