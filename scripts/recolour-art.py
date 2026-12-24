"""Makes the brand-colour versions of the approved drawings. Only colours change, never shapes.
Usage: python3 scripts/recolour-art.py in.svg out.svg
Brand: Oni Red #C51620, Deep Black #0B0B0B, Warm White #F8F5EB, Amber Gold #D4A154"""
import colorsys, re, sys

# Gradients first (by name), then single colours, then a rule for the stone of the building.
GRADIENTS = {
    'sky-g': ['#0b0b0b', '#260d0e', '#7a1319', '#b8481f', '#d4a154'],
    'og-wall': ['#0b0b0b', '#1b1412', '#2d1f19'], 'og-red': ['#24090b', '#7d1219'],
    'eg-wall': ['#25150c', '#6e451c'], 'backlit': ['#ffd68f', '#d4a154'], 'walnut': ['#3a2316', '#130c09'],
    'brass': ['#ecc88c', '#a5762f'], 'linen': ['#f8f5eb', '#b3a58c'],
    'ox-g': ['#c51620', '#6b0c12'], 'ox2-g': ['#96111a', '#48080c'],
}
SCENE = {
    '#c79a5b': '#d4a154', '#e9c98d': '#ecc88c', '#e7bf72': '#e6b765', '#7d5a30': '#8a6428', '#775c36': '#80602f',
    '#b3151d': '#c51620', '#7c1a1d': '#8f141b', '#5e1216': '#7d1219', '#3f0b0e': '#520c11', '#a8353a': '#c51620',
    '#4c0e12': '#6b0c12', '#712e31': '#7d1219', '#8d2428': '#a3131b', '#d8432f': '#e0392f', '#8a2a2a': '#8f141b',
    # the green upholstery and crockery of the 1st floor become black lacquer; plants stay green
    '#1d4236': '#2a1c17', '#25483c': '#35241d', '#2f5a4c': '#1c1513', '#245a49': '#241915', '#0c1512': '#0b0b0b', '#0e2a22': '#17100e',
    '#123c2d': '#24301c', '#1f5b43': '#3a4a2a', '#7fd09a': '#d4a154', '#4f7a5a': '#5a6b3e',
    '#efe4cf': '#f8f5eb', '#f3e4da': '#f8f5eb', '#7a3320': '#5a3a24',
}
STONE = {'neighbours', 'building', 'roof', 'facade', 'upper-windows', 'glass-front', 'unlit-hyakai-windows', 'mall-entrance', 'square'}
STONE_GRADIENTS = {'wall-g', 'side-g', 'glass-g', 'quiet-g', 'mall-g', 'square-g'}

def stone(h):
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    hue, light, _ = colorsys.rgb_to_hls(r, g, b)
    return '#%02x%02x%02x' % tuple(round(255 * v) for v in colorsys.hls_to_rgb(.07, .035 + light * .43, .13))

HEX = re.compile(r'#[0-9a-fA-F]{6}\b')
bare = lambda i: i.removeprefix('phone-')
s = open(sys.argv[1]).read()
shapes = re.sub(HEX, '', s)

def gradient(m):
    name, body = bare(m[2]), m[3]
    if name in GRADIENTS:
        new = iter(GRADIENTS[name]); return m[1] + HEX.sub(lambda _: next(new), body)
    return m[1] + HEX.sub(lambda c: stone(c[0]), body) if name in STONE_GRADIENTS else m[0]
s = re.sub(r'(<linearGradient\b[^>]*?id="([^"]+)"[^>]*>)(.*?)(?=</linearGradient>)', gradient, s, flags=re.S)

end = s.index('</defs>'); parts = re.split(r'(?=<g id=")', s[end:]); out = [parts[0]]
for p in parts[1:]:
    name = bare(re.match(r'<g id="([^"]+)"', p)[1])
    if name in STONE: p = HEX.sub(lambda c: stone(c[0]), p)
    elif name in ('logo-hyakai', 'sign-panel'): p = p.replace('#ffcf96', '#ff2a30').replace('#f8f5eb', '#c51620').replace('fill="url(#halo)"', 'fill="url(#halo)" opacity=".35"').replace('fill="url(#phone-halo)"', 'fill="url(#phone-halo)" opacity=".35"')
    elif name.startswith('label'): p = p.replace('#e9c98d', '#d4a154')
    elif name.startswith('logo-archhoefe'): p = p.replace('#e3d5bf', '#b8ad9c')  # quieter than the Hyakai sign
    else: p = HEX.sub(lambda c: SCENE.get(c[0].lower(), c[0]), p)
    out.append(p)
s = s[:end] + ''.join(out)
assert re.sub(HEX, '', s).replace(' opacity=".35"', '') == shapes.replace(' opacity=".35"', ''), 'a shape changed'
open(sys.argv[2], 'w').write(s)
