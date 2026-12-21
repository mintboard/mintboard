# Caratteri delle carte

Tutti con licenza **SIL Open Font License 1.1**: si possono usare, incorporare nei giochi esportati e ridistribuire, ma non vendere da soli. File woff2 (sottoinsieme latino, con le lettere accentate italiane) presi da Fontsource, che ripubblica i file di Google Fonts.

| Famiglia | File | Uso (richiesta 11 del design) |
|---|---|---|
| Fraunces | fraunces-latin-700-italic, fraunces-latin-600-normal | titoli e numeri, famiglia Fiaba |
| Alegreya | alegreya-latin-400-normal, alegreya-latin-700-normal | testo, Fiaba |
| Cinzel | cinzel-latin-700-normal | titoli e numeri, Epico |
| Crimson Pro | crimson-pro-latin-400-normal, crimson-pro-latin-700-normal | testo, Epico |
| Lilita One | lilita-one-latin-400-normal | titoli e numeri, Gioco digitale |
| Nunito | nunito-latin-700-normal, nunito-latin-800-normal | testo, Gioco digitale |
| Barlow Condensed | barlow-condensed-latin-700-normal | titoli e numeri, Tecnico |
| Barlow | barlow-latin-400-normal, barlow-latin-600-normal | testo, Tecnico |
| Patrick Hand | patrick-hand-latin-400-normal | tutto, Fatto a mano |
| Archivo Black | archivo-black-latin-400-normal | titoli e numeri, Moderno |
| Archivo | archivo-latin-400-normal, -600-normal, -700-normal, -800-normal | testo, Moderno; Torre (M53.11) |
| Source Serif 4 | source-serif-4-latin-400-normal, -400-italic | testo, Torre (M53.11) |
| EB Garamond | eb-garamond-latin-400-normal, -400-italic, -600-normal | testo, Notturno e Penombra (M53.11) |
| Lexend | lexend-latin-400-normal, -700-normal, -800-normal | tutto, Bastione (M53.11) |
| Alegreya Sans | alegreya-sans-latin-400-normal, -700-normal | titoli e testo, Brace (M53.11); Alegreya ha anche -400-italic |
| Oswald | oswald-latin-500-normal, -700-normal | titoli e numeri, Corazza (M53.11) |
| Bebas Neue | bebas-neue-latin-400-normal | titoli e numeri, Fiera (M53.11) |
| Rubik | rubik-latin-800-normal | titoli, Contado (M53.11); Cinzel ha anche -600-normal (Arcano) |
| Bangers | bangers-latin-400-normal | titoli e numeri, Araldo (M53.11); Archivo ha anche -400-italic, -700-italic e -800-italic |
| Pacchetti (M54.7) | anton 400, archivo 500, barlow-condensed 500/600, barlow-semi-condensed 400/600/700/700i, bitter 600/700, cinzel 400, cormorant-garamond 400i/700, courier-prime 400, fraunces 700, fredoka 700, grenze 700, lato 400/700, libre-baskerville 700, libre-franklin 400, lora 400/400i, marcellus 400, merriweather 400i, nunito 900, nunito-sans 400, oswald 600, outfit 800, pixelify-sans 400/500/700, playfair-display 700/700i, saira-condensed 700, silkscreen 400/700, source-sans-3 400/400i/600, space-mono 400/700 | i font degli slot.json dei pacchetti di Design; file <famiglia>-latin-<peso>-<normal|italic> |
| Pacchetti, lotto 3 (M54.7) | bungee 400, bungee-inline 400, cormorant-sc 700, crimson-pro 400i, crimson-text 400, fjalla-one 400, josefin-sans 600/700, luckiest-guy 400, macondo 400, marcellus-sc 400, mulish 400, nunito 400, poppins 400, rye 400, spectral 400/400i, spectral-sc 700 | come sopra |
| Pacchetti, lotto 4 (M54.7) | montserrat 400/800, oswald 400, poppins 500/800/400i/800i | come sopra; Lilita One non ha corsivi, il corsivo di Scorciatoia è inclinato dal browser |
| Pacchetti, lotto 5 (M54.7) | lora 700i, poppins 600/700 | come sopra |
| Pacchetti, lotto 6 (M54.7) | lora 700, orbitron 600/800 | come sopra |

Si caricano con `Stile.font("<file senza .woff2>")`. I simboli che mancano (★ ⚔ ♜) arrivano dal carattere di base. Nell'esportazione web entrano grazie al filtro `fonts/*.woff2` in `export_presets.cfg`.

## Caratteri dell'interfaccia (richiesta 22)

Gli stessi dello studio, con licenza OFL 1.1, da Fontsource: menu, barre, pannelli, bottoni, dialoghi e scritte sul piano.

| Famiglia | File | Uso |
|---|---|---|
| Schibsted Grotesk | schibsted-grotesk-latin-400-normal, -500-normal, -600-normal | testo, bottoni, titoli |
| Geist Mono | geist-mono-latin-400-normal, -500-normal | numeri (punti, round, risorse, codici) e Label maiuscole |
