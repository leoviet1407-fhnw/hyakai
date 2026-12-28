"""Makes the web pictures from the approved realistic building pictures.
Usage: python3 scripts/photo-art.py DIR   (needs Pillow and numpy)
DIR holds the four 2560x1600 pictures, the side strips edge-left.png and edge-right.png (480 px of the
1600x1000 picture on each side) and the sharp close-ups room-og.png (for the v2 pictures: room-og-v2.png, renamed) and room-eg.png (crops as in ROOMS, src/site.js).
For phones: the four 1560x2880 pictures and phone-edge-left.png, phone-edge-right.png and the same with -lit (260 px of 780 on each side)."""
import sys
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1].rstrip('/') + '/'
load = lambda name: Image.open(src + name).convert('RGB')


def soft(mask, grow, blur):
    return mask.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(grow)).filter(ImageFilter.GaussianBlur(blur))


# The unlit building, and one see-through layer per floor: only the part that changes when its lights go on.
def building(base, size, out, layer, quality):
    unlit = load(base + '-floors-unlit.jpg')
    unlit.resize(size, Image.LANCZOS).save(f'public/{out}.webp', quality=quality, method=6)
    for floor, name in (('og', '-only-1og-lit.jpg'), ('eg', '-only-eg-lit.jpg')):
        lit = load(base + name)
        change = np.abs(np.asarray(lit, np.int16) - np.asarray(unlit, np.int16)).max(2) > 5
        mask = soft(Image.fromarray((change * 255).astype('uint8')), 13, 7)
        lit = lit.resize(size, Image.LANCZOS)
        lit.putalpha(mask.resize(size))
        lit.save(f'public/{layer}-{floor}.webp', quality=quality, method=6)


base = 'hyakai-real-desktop-v2'
building(base, (2400, 1500), 'facade', 'floor', 80)
for floor in ('og', 'eg'):
    load(f'room-{floor}.png').save(f'public/room-{floor}.webp', quality=82, method=6)
for side in ('left', 'right'):
    load(f'edge-{side}.png').save(f'public/facade-{side}.webp', quality=76, method=6)

phone = 'hyakai-real-phone-v2'
building(phone, (1170, 2160), 'phone', 'phone', 78)
for floor, name, (x, y, w, h) in (('og', '-only-1og-lit.jpg', (40, 300, 702, 346)), ('eg', '-only-eg-lit.jpg', (22, 862, 736, 490))):
    load(phone + name).crop((x * 2, y * 2, (x + w) * 2, (y + h) * 2)).save(f'public/room-{floor}-phone.webp', quality=80, method=6)
# Phones show both floors lit most of the time, so the wall beside the lamps needs its own lit strip.
for side in ('left', 'right', 'left-lit', 'right-lit'):
    load(f'phone-edge-{side}.png').save(f'public/phone-{side}.webp', quality=76, method=6)

# Picture for shared links (1200x630), cut from the lower part of the building.
both = load(base + '.jpg')
w, h = both.size
cut = round(w * 630 / 1200)
both.crop((0, h - cut - 64, w, h - 64)).resize((1200, 630), Image.LANCZOS).save('public/share.jpg', quality=86)
