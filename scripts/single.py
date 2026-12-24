"""web/ 을 HTML 한 파일로 합친다: python3 scripts/single.py <out.html>"""
import pathlib, sys
W = pathlib.Path(__file__).resolve().parent.parent/'web'
h = (W/'index.html').read_text()
h = h.replace('<link rel="stylesheet" href="styles.css">', '<style>' + (W/'styles.css').read_text() + '</style>')
h = h.replace('<script src="core.js">', '<script src="data/bundle.js"></script>\n<script src="core.js">')
for f in ('data/bundle.js', 'core.js', 'app.js'):
    h = h.replace(f'<script src="{f}"></script>', '<script>' + (W/f).read_text() + '</script>')
pathlib.Path(sys.argv[1]).write_text(h)
