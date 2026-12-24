# Hiperaktif mod, sevinme ve zincirleme komutlar
import sys, os
from playwright.sync_api import sync_playwright
O = '/tmp/mebo-ekran'; os.makedirs(O, exist_ok=True)
U = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../web/dist/index.html'))
kaldi = 0
def ok(ad, s, b=''):
    global kaldi; kaldi += (not s); print(('  ✓ ' if s else '  ✗ ') + ad + (f'  ({b})' if b != '' else ''), flush=True)
with sync_playwright() as p:
    t = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    s = t.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, locale='tr-TR').new_page()
    hata = []; s.on('pageerror', lambda e: hata.append(str(e))); s.on('console', lambda m: hata.append(m.text) if m.type == 'error' else None)
    s.goto(U); s.tap('#simAc'); s.wait_for_timeout(1500); ev = s.evaluate
    def yasat(k, n):
        ev('meboIc.dunya.x=150;meboIc.dunya.y=185;window.yol=0;window.ses=new Set()'); s.tap(f'[data-m={k}]'); gor = []; c = 0; ox, oy, yol = 150, 185, 0
        for i in range(n):
            s.wait_for_timeout(80); y = ev('[meboIc.ozel&&meboIc.ozel.yazi, meboIc.dunya.carpti, meboIc.dunya.x, meboIc.dunya.y]'); c += bool(y[1]); yol += ((y[2]-ox)**2 + (y[3]-oy)**2) ** .5; ox, oy = y[2], y[3]
            if not gor or gor[-1] != y[0]: gor.append(y[0])
            if i == n // 2: s.screenshot(path=f'{O}/30-{k}.png')
        return gor, c, yol
    s.tap('[data-g=mod]'); h = yasat('gez', 150); ok('Canlı Mebo tempolu', len(h[0]) >= 6, f'{len(h[0])} cümle / 13 sn, {h[2]:.0f} cm, {h[1]} temas anı'); print('    ' + ' | '.join(map(str, h[0][:14])))
    a0 = ev('meboIc.dunya.a'); ev("window.meboDuy('hayır oraya gitme', false)"); s.wait_for_timeout(350); ok('“Hayır, oraya gitme” yarım cümlede algılanır', ev("meboIc.ozel.tur") == 'program', s.inner_text('#soz')); s.wait_for_timeout(2600); ok('Uyarıdan sonra dönüp yaşamaya devam eder', ev("meboIc.ozel.tur") == 'gez')
    ev("window.meboDuy('geri dön', false)"); s.wait_for_timeout(350); ok('“Geri dön” deyince gelir', ev("meboIc.ozel.tur") == 'program', s.inner_text('#soz')); s.wait_for_timeout(3200); ev('meboIc.durdur()'); s.wait_for_timeout(300)
    h = yasat('hiper', 130); ok('Hiperaktif', ev('!!meboIc.ozel') and len(h[0]) >= 5, f'{len(h[0])} davranış, {h[2]:.0f} cm, {h[1]} temas anı'); print('    ' + ' | '.join(map(str, h[0][:14])))
    d = s.locator('#dur').bounding_box(); s.mouse.move(d['x'] + 39, d['y'] + 30); s.mouse.down(); s.mouse.up(); s.wait_for_timeout(250); ok('DUR hiperaktifi de keser', ev('meboIc.robot.d.acil && !meboIc.ozel && meboIc.dunya.r.guc(6)+meboIc.dunya.r.guc(9)+meboIc.dunya.r.guc(5)+meboIc.dunya.r.guc(10)===0')); s.mouse.down(); s.mouse.up(); s.wait_for_timeout(500)
    ev('meboIc.dunya.x=150;meboIc.dunya.y=150;meboIc.dunya.a=0'); y = s.locator('#yuz').bounding_box(); cx, cy = y['x'] + y['width'] / 2, y['y'] + y['height'] / 2
    s.mouse.move(cx, cy); s.mouse.down()
    for i in range(26): s.mouse.move(cx + (80 if i % 2 else -80), cy, steps=3); s.wait_for_timeout(130)
    s.mouse.up(); s.screenshot(path=O + '/31-sevgi.png'); s.wait_for_timeout(300); ok('Okşayınca sevinç turu', bool(ev('meboIc.ozel&&meboIc.ozel.yazi')), ev('meboIc.ozel&&meboIc.ozel.yazi')); s.wait_for_function('!meboIc.ozel', timeout=25000)
    ev("meboIc.dunya.oda.en=900;meboIc.dunya.oda.boy=900;meboIc.dunya.oda.kutular.length=0;meboIc.dunya.x=450;meboIc.dunya.y=200;meboIc.dunya.a=0"); s.wait_for_timeout(600)
    ev("meboIc.emir('60 santim ileri git')"); s.wait_for_timeout(600); s.wait_for_function('!meboIc.ozel', timeout=15000); g = 200 - ev('meboIc.dunya.y'); ok('“60 santim ileri git” sensörle ölçülür', abs(g - 60) < 12, f'{g:.0f} cm')
    s.tap('[data-g=numara]'); s.fill('#yazI', 'sağa dön, iki kere havla ve kuyruk salla'); s.press('#yazI', 'Enter'); s.wait_for_timeout(500); print('    ' + s.inner_text('#soz')); s.screenshot(path=O + '/32-numara.png'); s.wait_for_function('!meboIc.ozel', timeout=15000)
    ev("meboIc.emir('bunun adı fırtına olsun')"); s.wait_for_timeout(200); ev("meboIc.emir('fırtına')"); s.wait_for_timeout(300); ok('Öğrettiğin numarayı adıyla yapar', ev("!!meboIc.ozel && meboIc.ozel.p.ad==='Fırtına'")); s.wait_for_function('!meboIc.ozel', timeout=15000)
    ev("meboIc.modAc('hiper')"); s.wait_for_timeout(1500); ev("meboIc.emir('havla')"); s.wait_for_timeout(300); a = ev('meboIc.ozel.tur'); s.wait_for_timeout(1500); ok('Komuttan sonra kendi haline döner', a == 'program' and ev('meboIc.ozel&&meboIc.ozel.tur') == 'hiper'); ev("meboIc.emir('dur')"); s.wait_for_timeout(1200); ok('“Dur” deyince durur ve dönmez', ev('!meboIc.ozel'))
    ev("meboIc.emir('3 saniye hiperaktif ol sonra zıpla')"); s.wait_for_timeout(2000); b = ev('meboIc.ozel&&meboIc.ozel.yazi'); s.wait_for_function('!meboIc.ozel', timeout=15000); ok('Süreli hiperaktif biter', True, b)
    ev("meboIc.modAc('hiper')"); s.wait_for_timeout(1500); ev("(()=>{const h=meboIc.robot.hat;h.acik=false;h.onKop('uzak')})()"); s.wait_for_timeout(300)
    ok('Beklenmedik kopmada çökmez, ekran sınırlı', ev('!meboIc.robot.hat'))
    s.tap('#simAc'); s.wait_for_timeout(1500); s.evaluate("meboIc.simYap(false)"); s.wait_for_timeout(400); s.tap('[data-g=sur]'); s.tap('#simGor'); ev("meboIc.jiroAc && 0; meboIc.dunya.oda.en=300;meboIc.dunya.oda.boy=220;meboIc.dunya.oda.kutular=[[60,40,40,20],[200,60,30,40]];meboIc.dunya.x=150;meboIc.dunya.y=180;meboIc.dunya.a=0"); ev('meboIc.harita.sil()'); ev("meboIc.kos({adim:[{t:'mod',no:2,sn:9}]})"); s.wait_for_timeout(9500); s.screenshot(path=O + '/33-harita.png'); ok('Gerçek robotta tahmini harita', ev('meboIc.harita.iz.length') > 15 and ev('meboIc.harita.engel.length') > 5, f"{ev('meboIc.harita.iz.length')} iz, {ev('meboIc.harita.engel.length')} engel")
    ev("meboIc.kopma.push({t:Date.now(),neden:'uzak',hareket:true},{t:Date.now(),neden:'uzak',hareket:true,sifir:true})"); s.tap('#bag'); s.wait_for_timeout(400); print('    ' + s.inner_text('#yaprak').replace(chr(10), ' / ')); s.screenshot(path=O + '/34-teshis.png')
    ok('Konsolda hata yok', not hata, hata[:3]); t.close()
print('kaldı', kaldi); sys.exit(kaldi > 0)
