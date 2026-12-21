# Ritaglia un'immagine del gioco: un riquadro in frazioni (0-1) di larghezza e altezza.
# Uso: uv run --with pillow python -I ritaglia.py <da> <a> <x> <y> <larghezza> <altezza>
import sys
from PIL import Image

da, a = sys.argv[1], sys.argv[2]
x, y, w, h = (float(v) for v in sys.argv[3:7])
assert 0 <= x < 1 and 0 <= y < 1 and 0 < w <= 1 - x + 1e-9 and 0 < h <= 1 - y + 1e-9, "riquadro fuori dall'immagine"
im = Image.open(da)
W, H = im.size
r = im.crop((round(x * W), round(y * H), round((x + w) * W), round((y + h) * H)))
r.save(a)
print(f"{r.width}x{r.height}")
