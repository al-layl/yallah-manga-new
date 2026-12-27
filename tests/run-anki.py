# Real Anki with the real AnkiConnect add-on, on a throwaway collection. Needs: pip install aqt, and a clone of github.com/FooSoft/anki-connect.
import os,sys,shutil,json
from pathlib import Path
os.environ.setdefault('QT_QPA_PLATFORM','offscreen'); os.environ['ANKI_SINGLE_INSTANCE_KEY']='yalla-test'; os.environ['QTWEBENGINE_CHROMIUM_FLAGS']='--no-sandbox'; os.environ['QTWEBENGINE_DISABLE_SANDBOX']='1'
base=Path('/home/claude/anki/base')
if '--keep' not in sys.argv: shutil.rmtree(base,ignore_errors=True)
base.mkdir(exist_ok=True); ad=base/'addons21'/'2055492159'
if not ad.exists():
    shutil.copytree('/home/claude/anki/ac/plugin',ad); c=json.loads((ad/'config.json').read_text()); c['webCorsOriginList']=['http://localhost','http://localhost:8123']; c['webBindPort']=8770; (ad/'config.json').write_text(json.dumps(c))
import anki.lang, aqt; anki.lang.set_lang('en')
from aqt.profiles import ProfileManager
pm=ProfileManager(base); pm.setupMeta(); pm.profiles() or pm.create('User 1'); pm.load(pm.profiles()[0]); pm.meta['firstRun']=False; pm.meta['defaultLang']='en'; pm.set_update_check(False); pm.set_check_for_addon_updates(False); pm.profile['autoSync']=False; pm.profile['numBackups']=0; pm.save(); pm.db.close()
import aqt.errors
for n in ('showText','showWarning'):
    if hasattr(aqt.errors,n): setattr(aqt.errors,n,lambda t,*a,**k: print('ANKI ERROR',t,flush=True))
sys.argv=['anki','-b',str(base),'-p','User 1','-l','en']
aqt._run(sys.argv)
