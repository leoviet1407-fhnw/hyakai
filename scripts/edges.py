"""Makes the edge strips that continue the drawing sideways when the screen is wider than the building.
Each strip is the average of the outermost columns, so sky, neighbours and pavement run on without a seam."""
from PIL import Image
for name in ('facade', 'phone'):
    im = Image.open(f'public/{name}.webp').convert('RGB'); w, h = im.size
    for side, box in (('left', (1, 0, 13, h)), ('right', (w - 13, 0, w - 1, h))):
        im.crop(box).resize((1, h), Image.BOX).resize((4, h)).save(f'public/{name}-{side}.webp', quality=92)
