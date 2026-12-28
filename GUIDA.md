# Issue Turin: guida al sito

Tutto si fa dal browser, anche da Windows. Non serve installare niente.

## 1. Mettere il sito online (una volta sola, gratis)

1. Apri il repository `issue-turin` su GitHub.
2. Il repository deve essere **Public**: con il piano gratuito GitHub Pages funziona solo così. Se è privato: **Settings**, in fondo **Danger Zone**, **Change visibility**.
3. Vai in **Settings**, poi **Pages**.
4. In **Source** scegli **Deploy from a branch**. In **Branch** scegli `main` e `/ (root)`. Premi **Save**.
5. Aspetta un paio di minuti e ricarica: in alto compare l'indirizzo, di solito `https://TUONOME.github.io/issue-turin/`.

Attenzione: "Public" vuol dire che chiunque può vedere anche i file, non solo il sito. Non caricare qui candidature o dati degli autori.

## 2. Caricare la rivista

1. Rinomina il PDF esattamente così: `issue-01.pdf` (minuscolo, con lo zero).
2. Apri la cartella `issues` su GitHub.
3. **Add file**, **Upload files**, trascina il PDF, premi **Commit changes**.
4. Dopo un paio di minuti il libro 3D mostra il tuo PDF e il PDF di prova sparisce.

Il PDF è pubblico appena lo carichi, anche prima della data di uscita. Caricalo solo il giorno giusto.

**Correggere un numero:** carica di nuovo un file con lo stesso nome.
**Nuovo numero:** carica `issue-02.pdf`, poi `issue-03.pdf`. I numeri devono essere in fila, senza salti. Il sito aggiunge da solo i pulsanti per scegliere.

Come preparare il PDF:

- Pagine **singole**, non doppie pagine affiancate.
- Prima pagina la copertina, ultima pagina il retro.
- Pagine tutte della stessa misura, senza segni di taglio.
- Da browser GitHub accetta file fino a **25 MB**. Se pesa di più, esporta il PDF per il web o a 150 dpi.

## 3. Cambiare email, link e date

1. Apri `config.js` e premi la matita.
2. Scrivi tra le virgolette, per esempio `email: "ciao@esempio.it",`. Non togliere virgolette e virgole.
3. **Commit changes**.

Se l'uscita slitta, cambia `release` in `"2027-02-28"`.

## 4. Far arrivare le candidature

- **Modo semplice:** metti solo la tua email in `config.js`. Il modulo apre l'app email di chi si candida, con il testo già scritto.
- **Modo migliore:** crea un modulo gratuito su formspree.io, copia il suo indirizzo e incollalo in `formEndpoint`. Le candidature arrivano direttamente. Il piano gratuito ha un limite mensile: controllalo sul loro sito.

## 5. Cambiare i testi

I testi sono in `index.html`, divisi per pagina (cerca `HOME`, `JOIN`, `ABOUT`, `PARTNERS`, `PRIVACY`). Cambia solo le parole tra `>` e `<`.

## Da completare prima di pubblicare

- [ ] Email, Instagram e TikTok
- [ ] Verificare che il nome e @issue.turin siano liberi
- [ ] Misura delle pagine per gli autori (`pageSize`)
- [ ] Nota privacy: per quanto tempo conservi le candidature. Falla rileggere a qualcuno di competente
- [ ] Una candidatura di prova

## Se qualcosa non va

- **Non vedo le modifiche:** aspetta qualche minuto e ricarica con Ctrl + F5.
- **Il libro non cambia:** controlla il nome del file, `issue-01.pdf`, dentro `issues`.
- **Il sito è rotto dopo una modifica a `config.js`:** quasi sempre manca una virgoletta o una virgola. In **History** trovi la versione precedente.
- **Aprendo `index.html` con doppio clic il libro non parte:** è normale, funziona solo online.
