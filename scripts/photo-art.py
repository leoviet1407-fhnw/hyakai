"""Makes the desktop web pictures from the approved realistic building picture.
Usage: python3 scripts/photo-art.py DIR   (needs Pillow and numpy)
DIR holds the four 2560x1600 pictures, the side strips edge-left.png and edge-right.png (480 px of the
1600x1000 picture on each side) and the sharp close-ups room-og.png and room-eg.png (crops as in ROOMS, src/site.js)."""
import sys
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1].rstrip('/') + '/'
load = lambda name: Image.open(src + name).convert('RGB')
base = 'hyakai-real-desktop-v1'
size = (2400, 1500)
unlit = load(base + '-floors-unlit.jpg')
unlit.resize(size, Image.LANCZOS).save('public/facade.webp', quality=80, method=6)

# One see-through layer per floor: only the part that changes when its lights go on, with a soft border.
for floor, name in (('og', '-only-1og-lit.jpg'), ('eg', '-only-eg-lit.jpg')):
    lit = load(base + name)
    change = np.abs(np.asarray(lit, np.int16) - np.asarray(unlit, np.int16)).max(2) > 5
    mask = Image.fromarray((change * 255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(7))
    lit = lit.resize(size, Image.LANCZOS)
    lit.putalpha(mask.resize(size))
    lit.save(f'public/floor-{floor}.webp', quality=80, method=6)
    load(f'room-{floor}.png').save(f'public/room-{floor}.webp', quality=82, method=6)

for side in ('left', 'right'):
    load(f'edge-{side}.png').save(f'public/facade-{side}.webp', quality=76, method=6)

# Picture for shared links (1200x630), cut from the lower part of the building.
both = load(base + '.jpg')
w, h = both.size
cut = round(w * 630 / 1200)
both.crop((0, h - cut - 64, w, h - 64)).resize((1200, 630), Image.LANCZOS).save('public/share.jpg', quality=86)
