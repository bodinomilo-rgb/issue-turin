// ISSUE TURIN: LE IMPOSTAZIONI DEL SITO
// Cambia solo il testo tra le virgolette, poi salva. Se una voce è vuota "",
// il sito mostra un segnaposto tratteggiato ben visibile.
window.ISSUE_TURIN = {

  // Contatti
  email: "",        // esempio: "ciao@esempio.it"
  instagram: "",    // esempio: "https://www.instagram.com/nomeprofilo"
  tiktok: "",       // esempio: "https://www.tiktok.com/@nomeprofilo"

  // Modulo Join: incolla qui l'indirizzo di Formspree (vedi GUIDA.md).
  // Se è vuoto ma c'è l'email, il modulo prepara un'email già scritta.
  formEndpoint: "",

  // Formato delle pagine per gli autori, da confermare
  pageSize: "",     // esempio: "210 x 280 mm, PDF, 300 dpi"

  // Numeri della rivista. Il PDF va nella cartella "issues" e si chiama
  // issue-01.pdf, issue-02.pdf, issue-03.pdf e così via.
  issues: {
    "01": {
      title: "Day One",
      line: "Every day is a new beginning, but today is the first.",
      release: "2027-01-31",    // anno-mese-giorno. Se slitta: "2027-02-28"
      pagesDue: "2027-01-22"    // consegna delle pagine degli autori
    }
  },

  // PDF di prova, mostrato solo finché non carichi issue-01.pdf.
  // Per toglierlo scrivi: samplePdf: ""
  samplePdf: "issues/sample.pdf"
};
