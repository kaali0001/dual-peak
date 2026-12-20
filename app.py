"""Roadmap WSGI application. Standard library only; use Gunicorn for production."""
from datetime import date
import argparse, getpass, hashlib, hmac, html, json, os, re, secrets, sqlite3, time
from contextlib import contextmanager
from http.cookies import SimpleCookie, CookieError
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from wsgiref.simple_server import make_server

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get('DB_PATH', str(ROOT / 'data' / 'dual_peak.sqlite3')))
ORIGIN = os.environ.get('PUBLIC_ORIGIN', 'http://localhost:8000').rstrip('/')
SECURE = ORIGIN.startswith('https://')
if not SECURE and ORIGIN not in ('http://localhost:8000', 'http://127.0.0.1:8000'):
    raise RuntimeError('PUBLIC_ORIGIN must use HTTPS except for local development.')
COOKIE = '__Host-roadmap' if SECURE else 'roadmap_dev'
SAMPLE_ROUTINE = json.loads((ROOT / 'config/sample-routine.json').read_text())

TRACKS = {'engineering', 'academic', 'language', 'personal'}
MAX_BODY = 10_000_000
SESSION_SECONDS = 12 * 3600
PASSWORD_ROUNDS = 600_000

@contextmanager
def connect():
    DB.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DB, timeout=15)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA foreign_keys=ON')
    try:
        with c: yield c
    finally: c.close()

def init():
    with connect() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.executescript('''CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);''')

        for table in MODULES:
            c.execute(f"CREATE TABLE IF NOT EXISTS {table} (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, payload TEXT NOT NULL)")

def digest(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), PASSWORD_ROUNDS).hex()

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

def create_user(email, password, roadmap=None):
    email=email.strip().lower()
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email) or len(email)>254:
        raise ValueError('Enter a valid email address.')
    if not 12<=len(password)<=256: raise ValueError('Use a password of 12–256 characters.')
    salt=secrets.token_hex(16)
    with connect() as c:
        uid=c.execute('INSERT INTO users(email,salt,password) VALUES(?,?,?)',(email,salt,digest(password,salt))).lastrowid
        today=date.today()
        month=today.strftime('%B %Y')
        sample={'name':'Sample roadmap','tasks':[{'id':'sample-plan-'+str(i),'title':title,'month':month,'track':track,'done':False,'custom':True} for i,(title,track) in enumerate([('Choose a learning goal','personal'),('Complete a small project','engineering'),('Review progress','academic')])],'milestones':[[month,'First review','Reflect on progress and adjust your plan.']]}
        routine={k:SAMPLE_ROUTINE[k] for k in ('slots','activities','goal')}
        routine['activityNames']={a['id']:a['name'] for a in routine['activities']}
        write_state(c,uid,{**routine,'roadmap':sample if roadmap is None else roadmap,'roadmapArchive':[],'sessions':[],'journal':{},'reminders':[]})

def new_session(c, uid=None):
    token=secrets.token_urlsafe(32); csrf=secrets.token_urlsafe(32)
    duration=SESSION_SECONDS if uid is not None else 900
    c.execute('DELETE FROM sessions WHERE expires<=?',(int(time.time()),))
    c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(token_hash(token),uid,csrf,int(time.time())+duration))
    return token,csrf,duration

def cookie(token='', duration=0):
    return f'{COOKIE}={token}; Path=/; Max-Age={duration}; HttpOnly; SameSite=Lax'+('; Secure' if SECURE else '')

def get_session(c, env):
    try:
        jar=SimpleCookie(); jar.load(env.get('HTTP_COOKIE','')); m=jar.get(COOKIE)
        if not m or not re.fullmatch(r'[A-Za-z0-9_-]{43}',m.value): return None
        return c.execute('SELECT * FROM sessions WHERE token=? AND expires>?',(token_hash(m.value),int(time.time()))).fetchone()
    except CookieError: return None

def authenticated(s): return s is not None and s['user_id'] is not None

def response(start,status,body='',kind='text/html; charset=utf-8',extra=()):
    if isinstance(body,str): body=body.encode()
    headers=[('Content-Type',kind),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('X-Frame-Options','DENY'),('Referrer-Policy','same-origin'),('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")]
    if SECURE: headers.append(('Strict-Transport-Security','max-age=31536000'))
    start(status,headers+list(extra)); return [body]

def jresponse(start,status,obj): return response(start,status,json.dumps(obj,ensure_ascii=False),'application/json; charset=utf-8')
def redirect(start,to,extra=()): return response(start,'303 See Other','',extra=[('Location',to),*extra])
def login_page(csrf,message=''):
    return (ROOT/'frontend/login.html').read_text().replace('__CSRF__',html.escape(csrf,quote=True)).replace('__ERROR__',html.escape(message))

def read_body(env):
    try: n=int(env.get('CONTENT_LENGTH') or 0)
    except ValueError: raise ValueError('Invalid body size')
    if not 0<n<=MAX_BODY: raise ValueError('Invalid body size')
    return env['wsgi.input'].read(n)

def origin_ok(env):
    # Browser write requests must come from the configured exact origin.
    source=env.get('HTTP_ORIGIN')
    if source==ORIGIN: return True
    return (not SECURE and source in ('http://localhost:8000','http://127.0.0.1:8000')
            and source=='http://'+env.get('HTTP_HOST',''))

def valid_csrf(session, supplied):
    return bool(session and isinstance(supplied,str) and supplied.isascii() and hmac.compare_digest(session['csrf'],supplied))

def clean_state(value):
    if not isinstance(value,dict): raise ValueError('Invalid progress')
    tasks=value.get('tasks'); notes=value.get('notes','')
    if not isinstance(tasks,list) or len(tasks)>1000 or not isinstance(notes,str) or len(notes)>100000: raise ValueError('Invalid tasks or notes')
    out=[]; ids=set()
    for t in tasks:
        if not isinstance(t,dict): raise ValueError('Invalid task')
        i=t.get('id'); title=t.get('title'); month=t.get('month'); track=t.get('track')
        if not isinstance(i,str) or not 1<=len(i)<=100 or i in ids or not isinstance(title,str) or not 1<=len(title)<=200 or not isinstance(month,str) or not re.fullmatch(r'(January|February|March|April|May|June|July|August|September|October|November|December) [1-9][0-9]{3}',month) or not isinstance(track,str) or track not in TRACKS or type(t.get('done')) is not bool or type(t.get('custom')) is not bool: raise ValueError('Invalid task')
        ids.add(i)
        task={k:t[k] for k in ('id','title','month','track','done','custom')}
        raw=t.get('date')
        if raw is not None:
            if not isinstance(raw,str) or not re.fullmatch(r'[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}',raw):
                raise ValueError('Invalid task date')
            exact=date.fromisoformat(raw)
            names='January February March April May June July August September October November December'.split()
            if month!=f'{names[exact.month-1]} {exact.year}':
                raise ValueError('Task date does not match month')
            task['date']=raw
        out.append(task)
    name=value.get('name','My roadmap')
    if not isinstance(name,str) or not 1<=len(name.strip())<=100: raise ValueError('Invalid name')
    milestones=value.get('milestones',[])
    if not isinstance(milestones,list) or len(milestones)>500: raise ValueError('Invalid milestones')
    for m in milestones:
        if (not isinstance(m,list) or len(m)!=3 or
            any(not isinstance(x,str) or len(x)>1500 for x in m) or not m[1].strip()):
            raise ValueError('Invalid milestone')
    plan={'name':name.strip(),'tasks':out,'milestones':milestones}
    if notes: plan['notes']=notes  # Preserve old private notes in full backups only.
    return plan

# Only these fixed identifiers can be interpolated into SQL.
MODULES = {
    'routines': ('slots','theme','goal','activityNames','activities'),
    'study_sessions': ('sessions','liveTimer'),
    'journals': ('journal',),
    'reminders': ('reminders',),
    'roadmaps': ('roadmap','roadmapArchive'),
    'daily_records': ()
}
FRONT = ROOT/'frontend'
ASSETS = {'/'+str(p.relative_to(FRONT)):p for folder,ext in [('js','js'),('css','css')]
          for p in (FRONT/folder).glob('*.'+ext)}

def validate(s):
    if not isinstance(s,dict): raise ValueError()
    if not isinstance(s.get('roadmapArchive'),list): raise ValueError('Missing roadmap archive')
    s['roadmapArchive']=[clean_state(plan) for plan in s['roadmapArchive']]
    s['roadmap']=clean_state(s.get('roadmap'))
    for k in ('sessions','reminders','activities','slots'):
        if not isinstance(s.get(k,[]),list): raise ValueError()
    if not isinstance(s.get('journal',{}),dict): raise ValueError()
    if any(not isinstance(row,list) or len(row)!=3 or not all(isinstance(v,str) for v in row)
           for row in s.get('slots',[])): raise ValueError()
    if any(not isinstance(v,dict) for v in s.get('journal',{}).values()): raise ValueError()
    for k in ('sessions','reminders','activities'):
        if any(not isinstance(r,dict) for r in s.get(k,[])): raise ValueError()
    timer=s.get('liveTimer')
    if timer is not None and (not isinstance(timer,dict) or not isinstance(timer.get('parts'),list)
                              or any(not isinstance(p,dict) for p in timer['parts'])): raise ValueError()
    for r in s.get('reminders',[]):
        if not isinstance(r.get('date'),str) or not isinstance(r.get('time'),str): raise ValueError()
    for k,v in s.items():
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}',k):
            if not isinstance(v,dict) or not isinstance(v.get('times'),dict) or v.get('mode','normal') not in ('low','normal','high'): raise ValueError()
            if any(type(n) not in (float,int) or not 0<=n<=100000 for n in v['times'].values()): raise ValueError()
    return s

def write_state(c,uid,state):
    rest=validate(state).copy()
    for table,keys in MODULES.items():
        part={k:rest.pop(k) for k in keys if k in rest} if keys else rest
        payload=json.dumps(part,ensure_ascii=False,allow_nan=False)
        c.execute(f"INSERT INTO {table} VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload WHERE payload<>excluded.payload",(uid,payload))

def read_state(c,uid):
    out={}
    for table in MODULES:
        row=c.execute(f"SELECT payload FROM {table} WHERE user_id=?",(uid,)).fetchone()
        if row is None: raise sqlite3.DatabaseError()
        out.update(json.loads(row[0]))
    # Pre-8.2 accounts used a static timeline. Load it only for legacy data.
    if 'roadmapArchive' not in out:
        out['roadmapArchive']=[]
        out['roadmap'].setdefault('name','Original roadmap')
        out['roadmap'].setdefault('milestones',[])
    return out

def throttle(c, key, limit):
    now=int(time.time()); c.execute('DELETE FROM attempts WHERE until<=?',(now,))
    row=c.execute('SELECT count FROM attempts WHERE key=?',(key,)).fetchone()
    if row and row['count']>=limit: return False
    c.execute('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',(key,now+600)); return True

def application(env,start):
    path=env.get('PATH_INFO','/'); method=env.get('REQUEST_METHOD','GET')
    if path=='/css/login.css':
        return response(start,'200 OK',ASSETS[path].read_bytes(),'text/css; charset=utf-8')
    try:
        with connect() as c:
            s=get_session(c,env)
            if path in ('/','/login') and method=='GET':
                if authenticated(s): return redirect(start,'/app')
                if s: return response(start,'200 OK',login_page(s['csrf']))
                token,csrf,duration=new_session(c); return response(start,'200 OK',login_page(csrf),extra=[('Set-Cookie',cookie(token,duration))])
            if path=='/login' and method=='POST':
                if not origin_ok(env): return response(start,'403 Forbidden','Invalid request origin.')
                form=parse_qs(read_body(env).decode(),max_num_fields=10)
                if not valid_csrf(s,form.get('csrf',[''])[0]): return response(start,'403 Forbidden','Invalid session. Reload the sign-in page.')
                email=form.get('email',[''])[0].strip().lower(); password=form.get('password',[''])[0]
                if len(email)>254 or len(password)>256: return response(start,'400 Bad Request',login_page(s['csrf'],'Invalid credentials.'))
                peer=env.get('REMOTE_ADDR','unknown')
                if os.environ.get('TRUST_PROXY')=='1': peer=env.get('HTTP_X_REAL_IP',peer)
                if not throttle(c,'ip:'+peer,20) or not throttle(c,'email:'+token_hash(email),8):
                    return response(start,'429 Too Many Requests',login_page(s['csrf'],'Too many attempts. Try again in 10 minutes.'))
                u=c.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
                computed=digest(password,u['salt'] if u else '0'*32)
                if not u or not hmac.compare_digest(computed,u['password']): return response(start,'401 Unauthorized',login_page(s['csrf'],'Email or password is incorrect.'))
                c.execute('DELETE FROM sessions WHERE token=?',(s['token'],)); c.execute('DELETE FROM attempts WHERE key=?',('email:'+token_hash(email),))
                token,csrf,duration=new_session(c,u['id']); return redirect(start,'/app',[('Set-Cookie',cookie(token,duration))])
            if path in ASSETS or path in ('/app','/api/state','/api/logout'):
                if not authenticated(s):
                    return jresponse(start,'401 Unauthorized',{'error':'Sign in required.'}) if path.startswith('/api/') else redirect(start,'/')
                if path=='/app' and method=='GET':
                    return response(start,'200 OK',(FRONT/'index.html').read_bytes())
                if path in ASSETS and method=='GET':
                    mime='text/javascript' if path.endswith('.js') else 'text/css'
                    return response(start,'200 OK',ASSETS[path].read_bytes(),mime+'; charset=utf-8')
                if path=='/api/state' and method=='GET':
                    c.execute('BEGIN')
                    u=c.execute('SELECT email,revision FROM users WHERE id=?',(s['user_id'],)).fetchone()
                    return jresponse(start,'200 OK',dict(email=u['email'],state=read_state(c,s['user_id']),revision=u['revision'],csrf=s['csrf']))
                if not origin_ok(env) or not valid_csrf(s,env.get('HTTP_X_CSRF_TOKEN')): return jresponse(start,'403 Forbidden',{'error':'Invalid request origin or security token.'})
                if path=='/api/state' and method=='PUT':
                    data=json.loads(read_body(env)); revision=data.get('revision') if isinstance(data,dict) else None
                    if type(revision) is not int or revision<0: raise ValueError('Invalid revision')
                    state=data.get('state')
                    result=c.execute('UPDATE users SET revision=revision+1 WHERE id=? AND revision=?',(s['user_id'],revision))
                    if result.rowcount!=1: return jresponse(start,'409 Conflict',{'error':'Cloud version changed.'})
                    write_state(c,s['user_id'],state)
                    return jresponse(start,'200 OK',{'revision':revision+1})
                if path=='/api/logout' and method=='POST':
                    c.execute('DELETE FROM sessions WHERE token=?',(s['token'],)); return response(start,'200 OK','{}','application/json',extra=[('Set-Cookie',cookie())])
                return jresponse(start,'405 Method Not Allowed',{'error':'Method not allowed.'})
            return response(start,'404 Not Found','Not found.')
    except (ValueError,UnicodeError): return jresponse(start,'400 Bad Request',{'error':'Invalid request or progress data.'})
    except sqlite3.Error:
        return jresponse(start,'503 Service Unavailable',{'error':'Storage temporarily unavailable. Retry shortly.'})

def main():
    p=argparse.ArgumentParser(); sub=p.add_subparsers(dest='command',required=True)
    sub.add_parser('init'); user=sub.add_parser('create-user'); user.add_argument('email'); user.add_argument('--roadmap',type=Path)
    reset=sub.add_parser('reset-password'); reset.add_argument('email')
    serve=sub.add_parser('serve'); serve.add_argument('--port',type=int,default=8000)
    a=p.parse_args(); init()
    if a.command in ('create-user','reset-password'):
        password=getpass.getpass('Password (at least 12 characters): ')
        if password!=getpass.getpass('Confirm password: '): p.error('Passwords do not match')
        try:
            if a.command=='create-user': create_user(a.email,password,json.loads(a.roadmap.read_text()) if a.roadmap else None)
            else:
                if not 12<=len(password)<=256: raise ValueError('Use a password of 12–256 characters.')
                salt=secrets.token_hex(16)
                with connect() as c:
                    u=c.execute('SELECT id FROM users WHERE email=?',(a.email.strip().lower(),)).fetchone()
                    if not u: raise ValueError('Account not found.')
                    c.execute('UPDATE users SET salt=?,password=? WHERE id=?',(salt,digest(password,salt),u['id'])); c.execute('DELETE FROM sessions WHERE user_id=?',(u['id'],))
            print('Account saved.')
        except (ValueError,sqlite3.IntegrityError) as e: p.error(str(e))
    elif a.command=='serve':
        print(f'Local development: {ORIGIN}'); make_server('127.0.0.1',a.port,application).serve_forever()

if __name__=='__main__': main()
