# Marchio Mintboard (M65.4)

Dado-menta, variante B: faccia del 5 inclinata di 8°, foglie di menta. Regole d'uso in [DESIGN.md](../DESIGN.md), sezione «Marchio».

Per rigenerare i file (serve `sg700.ttf`, Schibsted Grotesk 700 da fontsource, accanto allo script):

    npm i opentype.js sharp png-to-ico
    node genera.mjs <cartella-uscita>

Non modificare gli SVG a mano: cambia lo script e rigenera.
