import json, tempfile, urllib.request as http, urllib.parse, re, threading, unittest
from urllib.error import HTTPError
from http.cookiejar import CookieJar
from pathlib import Path
import app

class Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        app.DB=Path(cls.tmp.name)/'test.db'
        app.init()
        app.create_user('owner@example.test','testing-only-pass',{'name':'Test plan','tasks':[{'id':str(i),'title':'Example '+str(i),'month':'January 2030','track':'personal','done':False,'custom':True} for i in range(53)],'milestones':[]})
        app.create_user('other@example.test','testing-only-pass')
        cls.server=app.make_server('127.0.0.1',0,app.application)
        cls.url=app.ORIGIN='http://127.0.0.1:'+str(cls.server.server_port)
        app.SECURE=False
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.tmp.cleanup()

    def test_app(self):
        def request(path,method='GET',data=None,csrf=''):
            headers={'Origin':self.url,'X-CSRF-Token':csrf}
            if isinstance(data,dict):
                data=json.dumps(data).encode()
                headers['Content-Type']='application/json'
            try:
                return client.open(http.Request(self.url+path,data,headers,method=method))
            except HTTPError as e:return e
        def login(user):
            nonlocal client
            client=http.build_opener(http.HTTPCookieProcessor(CookieJar()))
            self.assertEqual(request('/api/state').code,401)
            page=request('/app').read().decode()
            token=re.search('name="csrf" value="([^"]+)"',page)[1]
            body=urllib.parse.urlencode(dict(email=user+'@example.test',password='testing-only-pass',csrf=token)).encode()
            page=request('/login','POST',body).read().decode()
            self.assertIn('id="rmList"',page)
            for asset in re.findall('(?:href|src)="([^"]+)"',page):
                self.assertEqual(request('/'+asset).read(),(app.FRONT/asset).read_bytes())
            return json.load(request('/api/state'))
        client=None
        data=login('owner')
        state=data['state'];tasks=state['roadmap']['tasks']
        self.assertEqual(len(tasks),53)
        tasks[0].update(title='Changed',done=True,month='March 2030',date='2030-03-12')
        tasks.pop()
        state['roadmapArchive']=[json.loads(json.dumps(state['roadmap']))]
        state['roadmap']={'name':'2028 plan','tasks':[],'milestones':[['Jan','Next','Read']]}
        state['journal']={'2026-12-18':{'notes':'saved'}}
        state['slots']=[['09:00–10:00','Example','Details']]
        state['activities']=[{'id':'a','name':'Example'}]
        state['goal']=90
        state['sessions']=[{'id':'test','activity':'a','minutes':60}]
        state['reminders']=[{'date':'2030-01-01','time':'09:00'}]
        state['historicalActivity']={'2020-01':{'productivity_score':50}}
        state['2026-12-18']={'times':{'0':60}}
        payload=dict(revision=data['revision'],state=state)
        self.assertEqual(request('/api/state','PUT',payload).code,403)
        self.assertEqual(request('/api/state','PUT',payload,data['csrf']).code,200)
        self.assertEqual(request('/api/state','PUT',payload,data['csrf']).code,409)
        self.assertEqual(request('/api/logout','POST',csrf=data['csrf']).code,200)
        self.assertEqual(request('/api/state').code,401)
        other=login('other')['state']
        self.assertEqual(len(other['roadmap']['tasks']),3)
        self.assertEqual(other['roadmapArchive'],[])
        self.assertEqual(other['journal'],{})
        self.assertEqual(other['goal'],120)
        app.init()
        restored=login('owner')
        self.assertEqual(len(restored['state']['roadmapArchive'][0]['tasks']),52)
        self.assertEqual(restored['state']['roadmapArchive'][0]['tasks'][0]['date'],'2030-03-12')
        self.assertEqual(restored['state'],state)
        payload['revision']=restored['revision']
        tasks=state['roadmapArchive'][0]['tasks']
        for bad in ('2030-03-32','2030-02-28','2030-03-00'):
            tasks[0]['date']=bad
            self.assertEqual(request('/api/state','PUT',payload,restored['csrf']).code,400)
        tasks=state['roadmapArchive'][0]['tasks']
        tasks[0]['date']=None
        self.assertEqual(request('/api/state','PUT',payload,restored['csrf']).code,200)
        restored=json.load(request('/api/state'))
        self.assertNotIn('date',restored['state']['roadmapArchive'][0]['tasks'][0])
        payload['revision']=restored['revision']
        tasks[0]['title']=''
        self.assertEqual(request('/api/state','PUT',payload,restored['csrf']).code,400)
        self.assertEqual(json.load(request('/api/state')),restored)
    def test_legacy(self):
        app.create_user("legacy@example.test","test-only-password")
        with app.connect() as c:
            uid=c.execute("select id from users where email=?",("legacy@example.test",)).fetchone()[0]
            legacy={"roadmap":{"tasks":[],"notes":"Preserved"}}
            c.execute("UPDATE roadmaps SET payload=? WHERE user_id=?",(json.dumps(legacy),uid))
            state=app.read_state(c,uid)
            self.assertEqual(state["roadmapArchive"],[])
            self.assertEqual(len(state["roadmap"]["milestones"]),0)
            app.write_state(c,uid,state)
            self.assertEqual(app.read_state(c,uid)["roadmap"]["notes"],"Preserved")

if __name__=='__main__':unittest.main()
