# stand-in for an older AnkiConnect: cardsInfo takes no `fields`. The current one is tested for real, see anki-real.py
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json,re
S={'decks':['Default'],'models':{},'notes':{},'cards':{},'media':{},'log':[],'n':1000}
def info(n):
    v=S['notes'].get(n)
    if not v: return {}
    return {'noteId':n,'modelName':v['modelName'],'tags':v['tags'],'fields':{k:{'value':x,'order':i} for i,(k,x) in enumerate(v['fields'].items())},'cards':[c for c,q in S['cards'].items() if q['note']==n]}
def do(a,p):
    if a=='multi':
        out=[]
        for one in p['actions']:
            try: out.append({'result':do(one['action'],one.get('params',{})),'error':None})
            except Exception as e: out.append({'result':None,'error':repr(e)})
        return out
    S['log'].append(a)
    if a=='version': return 6
    if a=='getProfiles': return ['User 1']
    if a=='getActiveProfile': return 'User 1'
    if a=='notesInfo': return [info(n) for n in p['notes']]
    if a=='addTags':
        for n in p['notes']: S['notes'][n]['tags']=sorted(set(S['notes'][n]['tags'])|set(p['tags'].split()))
        return None
    if a=='addNotes': return [do('addNote',{'note':n}) for n in p['notes']]
    if a=='canAddNotes': return [True]*len(p['notes'])
    if a=='areDue': return [S['cards'][c]['state']!='done' for c in p['cards']]
    if a=='changeDeck': return None
    if a=='deleteNotes':
        for n in p['notes']: S['notes'].pop(n,None)
        return None
    if a=='getNumCardsReviewedToday': return 0
    if a=='getNumCardsReviewedByDay': return []
    if a=='getDeckConfig': return {'id':1,'name':'Default','new':{'perDay':20},'rev':{'perDay':200}}
    if a=='guiUndo': return True
    if a=='requestPermission': return {'permission':'granted','requireApiKey':False,'version':6}
    if a=='createDeck':
        if p['deck'] not in S['decks']: S['decks'].append(p['deck'])
        return 1
    if a=='deckNames': return S['decks']
    if a=='modelNames': return list(S['models'])
    if a=='createModel': S['models'][p['modelName']]={'fields':p['inOrderFields'],'css':p['css'],'t':{p['cardTemplates'][0]['Name']:{'Front':p['cardTemplates'][0]['Front'],'Back':p['cardTemplates'][0]['Back']}}}; return {}
    if a=='modelFieldNames': return S['models'][p['modelName']]['fields']
    if a=='modelTemplates': return S['models'][p['modelName']]['t']
    if a=='updateModelTemplates': S['models'][p['model']['name']]['t'].update(p['model']['templates']); return None
    if a=='updateModelStyling': S['models'][p['model']['name']]['css']=p['model']['css']; return None
    if a=='storeMediaFile': S['media'][p['filename']]=p['data']; return p['filename']
    if a=='retrieveMediaFile': return S['media'].get(p['filename'],False)
    if a=='findNotes':
        i=re.search(r'"Id:([^"]+)"',p['query'])[1]; return [n for n,v in S['notes'].items() if v['fields']['Id']==i]
    if a=='addNote':
        n=p['note']; assert n['deckName'] in S['decks'] and set(n['fields'])==set(S['models'][n['modelName']]['fields']); S['n']+=1; S['notes'][S['n']]=n; S['cards'][S['n']+5000]={'note':S['n'],'state':'new','css':0}; return S['n']
    if a=='updateNoteFields': S['notes'][p['note']['id']]['fields'].update(p['note']['fields']); return None
    if a=='getDeckStats': return {'1':{'deck_id':1,'name':p['decks'][0].split('::')[-1],'new_count':2,'learn_count':0,'review_count':0}}
    if a=='findCards':
        q=p['query']; return [c for c,v in S['cards'].items() if ('is:new' in q and v['state']=='new') or ('is:learn is:due' in q and '-is:learn' not in q and v['state']=='learn')]
    if a=='cardsInfo':
        if 'fields' in p: raise Exception("cardsInfo() got an unexpected keyword argument 'fields'")
        out=[]
        for c in p['cards']:
            v=S['cards'][c]; f=S['notes'][v['note']]['fields']; m=S['models']['YallaManga']; t=list(m['t'].values())[0]
            def r(x):
                for _ in range(8):
                    x=re.sub(r'\{\{#(\w+)\}\}((?:(?!\{\{[#^]).)*?)\{\{/\1\}\}',lambda k:k[2] if f[k[1]] else '',x,flags=re.S); x=re.sub(r'\{\{\^(\w+)\}\}((?:(?!\{\{[#^]).)*?)\{\{/\1\}\}',lambda k:'' if f[k[1]] else k[2],x,flags=re.S)
                return re.sub(r'\{\{(\w+)\}\}',lambda k:q if k[1]=='FrontSide' else f[k[1]],x)
            q=''; q=r(t['Front']); out.append({'cardId':c,'question':q,'answer':r(t['Back']),'css':m['css'],'nextReviews':['<\u20681\u2069m','<6m','<10m','4d'],'interval':0,'type':0 if v['state']=='new' else 1,'queue':0,'reps':0,'lapses':0,'deckName':S['notes'][v['note']]['deckName'],'note':v['note']})
        return out
    if a=='answerCards':
        for x in p['answers']: S['cards'][x['cardId']]['state']='learn' if x['ease']==1 else 'done'
        return [True]*len(p['answers'])
    if a=='sync': return None
    raise Exception('unsupported action')
class H(BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def out(s,b): b=json.dumps(b).encode(); s.send_response(200); s.send_header('Access-Control-Allow-Origin','*'); s.send_header('Access-Control-Allow-Headers','*'); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
    def do_OPTIONS(s): s.out({})
    def do_GET(s): s.out({'decks':S['decks'],'notes':list(S['notes'].values()),'models':S['models'],'media':list(S['media']),'log':S['log'],'cards':{k:v['state'] for k,v in S['cards'].items()}})
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        try: s.out({'result':do(d['action'],d.get('params',{})),'error':None})
        except Exception as e: s.out({'result':None,'error':repr(e)})
ThreadingHTTPServer(('',8766),H).serve_forever()
