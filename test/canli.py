# Kare isabeti (telefon üstte / değil), kendi kendine öğrenme, Canlı Mebo davranışları
import sys, os, math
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
    ev('meboIc.dunya.oda.kutular.length=0; meboIc.dunya.oda.en=900; meboIc.dunya.oda.boy=900; meboIc.dunya.solZayif=.9; meboIc.dunya.kayma=.72')
    def kare():
        ev('meboIc.dunya.x=450, meboIc.dunya.y=450, meboIc.dunya.a=0'); s.wait_for_timeout(300)
        ev('void meboIc.kos(meboIc.HAZIR[1])'); s.wait_for_timeout(500); s.wait_for_function('!meboIc.ozel', timeout=40000)
        return ev('[Math.hypot(meboIc.dunya.x-450,meboIc.dunya.y-450), meboIc.dunya.a*180/Math.PI]')
    a = kare(); b = ev('meboIc.jiroAc(true)'); c = kare()
    print(f'    telefonsuz: başlangıca {a[0]:.0f} cm uzak, toplam dönüş {a[1]:.0f}°'); ok('Telefon üstteyken kare kapanır', b and c[0] < 14 and abs(c[1] - 360) < 8, f'başlangıca {c[0]:.0f} cm, toplam dönüş {c[1]:.0f}°')
    ev('meboIc.ayar.donA=0, meboIc.ayar.donB=9; void meboIc.ogren()'); s.wait_for_timeout(500); s.wait_for_function('!meboIc.ozel', timeout=40000)
    n = ev('[meboIc.ayar.donA, meboIc.ayar.donB, meboIc.ayar.trim]'); ger = 2.585 / .72 / .95; ok('Dönüş süresini kendi öğrenir, motor ayarına dokunmaz', n[2] == 0 and abs(n[0] + n[1] * 90 - ger * 90) < 35, f'90° için {n[0]+n[1]*90:.0f} ms, doğrusu {ger*90:.0f} ms')
    ev('meboIc.jiroAc(false); meboIc.ayar.trim=0; meboIc.dunya.oda.en=300; meboIc.dunya.oda.boy=220; meboIc.dunya.solZayif=1; meboIc.dunya.kayma=1; meboIc.dunya.x=150; meboIc.dunya.y=150; meboIc.dunya.a=0')
    s.tap('[data-g=mod]'); s.wait_for_timeout(300); s.tap('[data-m=gez]'); gor = set(); carp = 0; n = 0
    for i in range(300):
        s.wait_for_timeout(100); y = ev('[meboIc.ozel&&meboIc.ozel.yazi, meboIc.dunya.carpti]'); gor.add(y[0]); carp += bool(y[1]); 
        if i in (20, 120, 220): s.screenshot(path=f'{O}/20-canli{i}.png')
    print('    ' + ' | '.join(str(g) for g in gor)); ok('Canlı Mebo 30 sn yaşar', ev('!!meboIc.ozel') and len(gor) >= 4, f'{len(gor)} davranış, {carp} temas anı')
    def ara(kosul, ms):   # davranış gelene kadar bekle
        for i in range(ms // 60):
            s.wait_for_timeout(60)
            if kosul(): return True
        return False
    # el birden belirince irkilme: robot dururken önüne kutu
    ev('window.kutuKoy=(u)=>{const d=meboIc.dunya;d.oda.kutular=[[d.x+Math.sin(d.a)*(u+10)-5,d.y-Math.cos(d.a)*(u+10)-5,10,10]]}')
    irk = False
    for _ in range(12):
        ev('meboIc.dunya.oda.kutular=[]')
        if ara(lambda: ev('meboIc.algi.g.length>=5 && meboIc.algi.cm===0 || meboIc.algi.g.length>=5 && meboIc.algi.cm>45'), 9000):
            ev('kutuKoy(11)')
            if ara(lambda: 'korktum' in str(ev('meboIc.ozel&&meboIc.ozel.yazi')), 900): irk = True; break
    ok('Birden önüne çıkınca irkilir', irk); 
    ev('meboIc.durdur(); meboIc.dunya.oda.kutular=[]'); s.wait_for_timeout(600); ev('kutuKoy(8)'); s.wait_for_timeout(2600); ok('El burnunda durunca mırlar', 'Mırrr' in s.inner_text('#soz'), s.inner_text('#soz')); s.screenshot(path=O + '/21-mirr.png')
    s.tap('[data-g=sensor]'); s.wait_for_timeout(500); print('    ' + s.inner_text('#gordum')); s.screenshot(path=O + '/22-sensor.png'); s.tap('[data-g=numara]'); s.wait_for_timeout(400); s.screenshot(path=O + '/23-numara.png')
    ok('Konsolda hata yok', not hata, hata[:3]); t.close()
print('kaldı', kaldi); sys.exit(kaldi > 0)
