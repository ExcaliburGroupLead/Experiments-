"""Bundle the local review HTML, styles, scripts and existing Summit artwork for offline review."""
from base64 import b64encode
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parent
def embed(match):
    asset = root / match.group(1)
    mime = {'.ttf':'font/ttf', '.jpg':'image/jpeg', '.svg':'image/svg+xml'}[asset.suffix]
    return 'data:' + mime + ';base64,' + b64encode(asset.read_bytes()).decode('ascii')

html = (root / 'index.html').read_text()
css = re.sub(r'(?<=url\()([^)]*)(?=\))', embed, (root / 'style.css').read_text())
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>'+css+'</style>')
html = re.sub(r'(?<=src=")([^"]+\.svg)(?=")', embed, html)
for script in ('catalog.js', 'app.js'):
    html = html.replace(f'<script src="{script}"></script>', '<script>'+(root / script).read_text()+'</script>')
# Preserve the bundled font licenses in the distributed offline copy.
assets = root / '../../../../challenge-app/summit-mobile/assets'
licenses = '\n'.join(p.read_text() for p in sorted(assets.glob('*-license.txt')))
html = html.replace('</html>', '<!--\n'+licenses.replace('--','—')+'\n-->\n</html>')
Path(sys.argv[1]).write_text(html)
