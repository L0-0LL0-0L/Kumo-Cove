from pathlib import Path
from subprocess import run
from zipfile import ZipFile
import hashlib, json, re, sys
pack = Path(sys.argv[1])
assert hashlib.sha256(pack.read_bytes()).hexdigest() == '210ca03020c6694bdc9d88fcedb03dff21cd203f9c1975e5679880ea6b2e2d29'
with ZipFile(pack) as z:
    fields = json.loads(z.read('manifest.json'))
    assert len(fields) == len(set(v['title'] for v in fields.values())) == 104
    for path, entry in fields.items():
        assert re.fullmatch(r'[a-zA-Z0-9.][a-zA-Z0-9_.-]+', path) and path not in ['..','.git','LICENSE']
        data = z.read(path)
        assert hashlib.sha256(data).hexdigest() == entry['sha']
        assert not Path(path).is_symlink()
        Path(path).write_bytes(data)
        run(['git','add','--',path], check=True)
        run(['git','commit','--quiet','-m',entry['title'],'--',path], check=True)
