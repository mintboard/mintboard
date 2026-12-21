# Scelte segrete, risposte fuori turno, ruoli segreti (M12)

Non reinventarli in regole.gd: usa gli helper del nucleo (manuale, `../../digital/README.md` § M12).
- Tutti scelgono di nascosto (voto, carta da giocare, asta chiusa): `apri_segreta`, `scegli_segreto`, `chiudi_segreta`.
- Una risposta fuori turno ("Nope!", "Mancato!"): `apri_finestra`, `mosse_finestra`, `passa_finestra`.
- Ruoli segreti (Avalon, Bang!): `assegna_ruoli` e `chi_vede()`.
Online si gioca "tra amici": dillo al designer se il gioco ha informazioni nascoste.
