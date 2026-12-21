// La versione online di Mintboard (account, crediti AI, studi ospitati su mintboard.co) è un servizio a parte
// e non sta in questo repository. Qui restano solo i due nomi che server.mjs importa: in locale non si usano mai.
const soloOnline = () => { throw new Error('Disponibile solo nella versione online di Mintboard (mintboard.co)'); };
export const lanciaOnline = soloOnline;
export const immagineOnline = soloOnline;
