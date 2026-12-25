import base64,re
from pathlib import Path
p=Path(__file__).parent
h=(p/'template.html').read_text()
for tag,file in [('FONT','Summit.ttf'),('PEAK','peak.jpg'),('MP4','Summit-Challenge-Finale.mp4'),('PNG','Summit-Finisher-Record.png')]:
 h=h.replace('__'+tag+'__',base64.b64encode((p/file).read_bytes()).decode())
(p/'Summit-Challenge-Finale.html').write_text(h)

