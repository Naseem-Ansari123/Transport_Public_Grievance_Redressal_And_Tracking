# Full UI demo. Needs a freshly seeded database (--reset), API on :5000 and Vite on :5173.
import base64, os, re, time
from playwright.sync_api import sync_playwright, expect
B='http://localhost:5173'; PW=os.environ['SEED_PASSWORD']
open('/tmp/p.png','wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))
def ok(m): print('PASS', m, flush=True)
with sync_playwright() as p:
    br=p.chromium.launch(); errors=[]
    def page():
        g=br.new_context(viewport={'width':1280,'height':900}).new_page(); g.set_default_timeout(10000); g.on('pageerror', lambda e: errors.append(str(e))); return g
    def login(email):
        g=page(); g.goto(B+'/login'); g.fill('#email',email); g.fill('#password',PW); g.click('button:has-text("Log in")'); expect(g.locator('h1')).to_contain_text('dashboard'); return g
    cit=[]; ids=[]
    for i,t in enumerate(['Deep crater at Hill Lane','Crater on Hill Lane junction','Hill Lane crater damaged my scooter']):
        g=page(); g.goto(B+'/register'); g.fill('#name',f'Citizen {i}'); g.fill('#email',f'ui{i}-{time.time_ns()}@demo.test'); g.fill('#password',PW); g.click('button:has-text("Register")'); expect(g.locator('h1')).to_contain_text('dashboard')
        g.click('nav >> text=Submit complaint'); g.click('text=Use demo location'); g.fill('#lat','19.1200'); g.fill('#title',t); g.fill('#description','Large pothole on the road at Hill Lane'); g.set_input_files('#photo','/tmp/p.png'); g.click('button:text-is("Submit complaint")')
        if i: expect(g.get_by_text('Similar reports exist')).to_be_visible(); g.click('button:text-is("Submit complaint")')
        expect(g.locator('h1')).to_contain_text('JC-'); expect(g.get_by_text('Keyword fallback')).to_be_visible(); cit.append(g); ids.append(g.locator('h1').inner_text())
    ok('3 citizens register and submit with photo; fallback source shown')
    c=cit[0]; c.click('nav >> text=My complaints'); box=c.get_by_label('Search')
    box.fill(ids[0][-5:]); expect(c.locator('tbody tr')).to_have_count(1)
    c.select_option('[aria-label="All categories"]','Drainage'); expect(c.get_by_text('No complaints found')).to_be_visible()
    c.select_option('[aria-label="All categories"]','Road Damage'); c.select_option('[aria-label="All statuses"]','Submitted'); expect(c.locator('tbody tr')).to_have_count(1)
    c.reload(); expect(c.locator('h1')).to_have_text('My complaints'); ok('search, combined filters, refresh keeps login')
    a=login('admin@demo.test'); a.click('nav >> text=Duplicates')
    for i in (1,2):
        card=a.locator('.card').filter(has_text=ids[0]).filter(has_text=ids[i]).filter(has_text='% match'); card.get_by_label('Select').check()
    a.click('button:has-text("Group 3 selected")'); inc=re.search(r'INC-\w+', a.get_by_text('Grouped into').inner_text()).group(); ok('admin groups 3 reports into '+inc)
    a.click('nav >> text=Incidents'); a.click('text='+inc); expect(a.get_by_text('Priority', exact=False).first).to_be_visible()
    a.select_option('#officerId', label='Demo officer'); a.fill('#slaHours','24'); a.click('button:text-is("Assign")'); expect(a.get_by_text('Assigned to Roads')).to_be_visible(); ok('priority shown, assigned with SLA')
    a.fill('#score','90'); a.fill('#reason','Near school'); a.click('text=Save priority'); expect(a.get_by_text('Priority 90/100')).to_be_visible(); ok('priority override')
    a.click('nav >> text=SLA'); expect(a.get_by_text('Time left').first).to_be_visible(); ok('SLA page')
    a.click('nav >> text=Map'); expect(a.locator('path.leaflet-interactive').first).to_be_visible(); a.locator('path.leaflet-interactive').first.click(); expect(a.locator('.leaflet-popup-content')).to_contain_text('JC-'); ok('map markers and popup (tiles not checked)')
    o=login('officer@demo.test'); o.click('nav >> text=Assigned incidents'); o.click('text='+inc)
    o.fill('#note','Crew dispatched'); o.click('text=Mark In Progress')
    o.get_by_label('Progress note').fill('Filling started'); o.click('button:text-is("Add note")'); expect(o.get_by_text('Filling started')).to_be_visible(); ok('officer progress')
    def evidence(n):
        o.get_by_label('What was repaired').fill(n); o.set_input_files('#photo','/tmp/p.png'); o.click('text=Upload evidence'); expect(o.get_by_text(n).first).to_be_visible()
    evidence('Patched once')
    def view(g):
        g.click('nav >> text=Verify fixes'); g.locator('a.card').first.click(); expect(g.locator('img[alt="After repair"]')).to_be_visible()
    view(cit[0]); cit[0].get_by_label('What is still wrong').fill('Still uneven'); cit[0].click('text=No, reject'); expect(cit[0].get_by_text('Admin Review').first).to_be_visible(); ok('evidence seen, citizen rejects')
    a.click('nav >> text=Incidents'); a.click('text='+inc); a.select_option('#action','reopen'); a.fill('#note','Redo the patch'); a.click('button:text-is("Apply")'); expect(a.get_by_text('Reopened').first).to_be_visible(); ok('admin reopens')
    o.reload(); evidence('Patched again')
    for g in cit:
        view(g); g.click('text=Yes, it is fixed'); expect(g.locator('img[alt="After repair"]')).to_be_visible(); g.wait_for_timeout(700)
    cit[0].reload(); expect(cit[0].get_by_text('Community Verified').first).to_be_visible(); ok('all 3 confirm, Verified Resolved')
    c=cit[2]; c.click('nav >> text=My complaints'); c.click('text='+ids[2]); expect(c.get_by_text('Verified Resolved').first).to_be_visible(); ok('timeline visible'); c.screenshot(path='/tmp/timeline.png'); h=page(); h.goto(B); h.screenshot(path='/tmp/landing.png')
    a.click('nav >> text=Incidents'); a.screenshot(path='/tmp/admin.png')
    c.goto(B+'/map'); expect(c.locator('h1')).to_contain_text('dashboard'); ok('citizen blocked from admin page')
    c.set_viewport_size({'width':390,'height':800}); c.screenshot(path='/tmp/mobile.png')
    assert not errors, errors; ok('no page errors'); br.close()
