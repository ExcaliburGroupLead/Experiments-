"""Create the downloadable source project. No local databases, secrets or generated bundles."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = Path(__file__).resolve().parents[1]
files = ['App.tsx', 'README.md', 'index.ts', 'app.json', 'eas.json', 'package.json', 'package-lock.json',
         'tsconfig.json', '.gitignore', '.prettierrc.json', 'Start-Summit.cmd', 'Start-Summit.command']
for folder, patterns in {'src': ['*.tsx','*.ts'], 'lib': ['**/*.ts'], 'scripts': ['*.mjs','*.js','archive.py'],
                        'tests': ['*.test.ts','pilot.md'], 'assets': ['*.ttf','*-license.txt','*.png','peak.jpg','mark.svg']}.items():
    for pattern in patterns:
        files.extend(str(p.relative_to(base).as_posix()) for p in (base/folder).glob(pattern))
output = base/'preview'/'Summit-Mobile.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w') as package:
    for name in sorted(set(files)):
        entry = ZipInfo('Summit-Mobile/' + name, (2026,12,13,0,0,0))
        entry.create_system = 3
        entry.external_attr = (0o100755 if name.endswith('.command') else 0o100644) << 16
        package.writestr(entry, (base/name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
print(output.name, output.stat().st_size, 'bytes')

