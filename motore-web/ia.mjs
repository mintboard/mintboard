// L'avversario: per ogni mossa gioca partite simulate immaginando le carte che non vede, come nucleo/ia.gd (livello normale).
// mosse_ia, se il gioco ce l'ha: le sole mosse che un giocatore sensato prende in considerazione.
export function scegli(w, s, g, caso, ms = 120) {
  const mosse = (x, chi) => (w.mosse_ia ? w.mosse_ia(x, chi) : w.mosse(x, chi)), legali = mosse(s, g);
  if (legali.length < 2) return legali[0];
  const somme = legali.map(() => 0), fine = performance.now() + ms;
  let giri = 0;
  do {
    legali.forEach((m, i) => {
      const x = w.determinizza(s, g, caso);
      w.applica(x, m, caso);
      for (let k = 0; k < 60 && !w.finita(x); k++) { const l = mosse(x, x.turno); w.applica(x, l[caso.randi_range(0, l.length - 1)], caso); }
      somme[i] += w.valuta(x, g);
    });
    giri++;
  } while (giri < 60 && performance.now() < fine);
  return legali[somme.indexOf(Math.max(...somme))];
}
