# Issue Turin: guida al sito

- Sito: https://bodinomilo-rgb.github.io/issue-turin/
- Pannello per modificarlo: https://bodinomilo-rgb.github.io/issue-turin/admin/

## La chiave (una volta sola)

La pagina del pannello si può aprire, ma senza chiave non si può cambiare niente. La chiave la crei tu su GitHub.

1. Apri il pannello e premi il link **questa pagina di GitHub**.
2. In **Repository access** scegli **Only select repositories**, poi **issue-turin**.
3. In **Permissions** controlla che ci sia **Contents: Read and write**. Nient'altro.
4. Premi **Generate token**, copia la chiave e salvala nel gestore di password.
5. Incollala nel pannello e premi **Entra**.

La chiave è come una password. Non mandarla a nessuno e non scriverla nei file del sito. Scade dopo un anno: ne crei un'altra allo stesso modo. Se la perdi o qualcuno la vede, cancellala su GitHub in Settings, Developer settings, Personal access tokens.

## Modificare il sito

1. Scegli la sezione: Rivista, Home, Partners, Join, About, Contatti, Aspetto, Privacy.
2. Cambia quello che vuoi.
3. **Anteprima** mostra il risultato senza pubblicarlo.
4. **Salva e pubblica**. Va online in un minuto o due.

I testi non salvati restano su quel dispositivo. PDF e immagini no: se chiudi prima di salvare, vanno scelti di nuovo.

## Caricare la rivista

In **Rivista** premi **Scegli PDF**, poi **Salva e pubblica**. Per il numero successivo premi **Aggiungi un numero**.

- Pagine **singole**, non doppie pagine affiancate.
- Prima pagina la copertina, ultima il retro.
- Pagine tutte della stessa misura, senza segni di taglio.
- Massimo 70 MB. Sotto i 25 MB si apre meglio su telefono.

Il PDF è pubblico appena salvi, anche prima della data di uscita.

## Attenzione

- Il repository è pubblico: chiunque può leggere i file e le versioni vecchie, anche un PDF che hai tolto. Non caricare candidature o dati degli autori.
- **Annullare:** nel pannello, **Versioni precedenti** apre lo storico su GitHub.
- **Candidature:** con la sola email, il modulo Join apre l'app email di chi si candida. Per riceverle direttamente crea un modulo su formspree.io e incolla l'indirizzo in **Contatti**.
- Etichette e messaggi del modulo Join (Name, Email, Send application) non sono nel pannello: stanno in `index.html` e `js/site.js`.
- **Non vedo le modifiche:** aspetta qualche minuto e ricarica.
