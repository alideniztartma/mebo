# Arayüz testi: python3 test/ekran.py [çıktı klasörü]
import sys, os, json
from playwright.sync_api import sync_playwright
O = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mebo-ekran'; os.makedirs(O, exist_ok=True)
U = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../web/dist/index.html'))
kaldi = 0
def ok(ad, s, b=''):
    global kaldi; kaldi += (not s); print(('  ✓ ' if s else '  ✗ ') + ad + (f'  ({b})' if b != '' else ''))
with sync_playwright() as p:
    t = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    c = t.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, locale='tr-TR')
    s = c.new_page(); hata = []; s.on('pageerror', lambda e: hata.append(str(e))); s.on('console', lambda m: hata.append(m.text) if m.type == 'error' else None)
    s.goto(U); s.wait_for_timeout(700); s.screenshot(path=O + '/1-uyku.png')
    ev = lambda k: s.evaluate(k)
    s.tap('#simAc'); s.wait_for_timeout(1600); s.screenshot(path=O + '/2-bagli.png')
    ok('Simülatör bağlanır, tanışır', ev('meboIc.robot.tur') == 'mebo')
    k = s.locator('#kol').bounding_box(); x, y = k['x'] + k['width'] / 2, k['y'] + k['height'] / 2
    s.mouse.move(x, y); s.mouse.down(); s.mouse.move(x + 14, y - 60, steps=4); s.wait_for_timeout(450); s.screenshot(path=O + '/3-surus.png')
    d = ev('meboIc.robot.d'); ok('Kol ileri: iki motor ileri', d['sol'] > 60 and d['sag'] > 60, f"{d['sol']},{d['sag']}")
    s.mouse.up(); s.wait_for_timeout(300); d = ev('meboIc.robot.d'); ok('Bırakınca durur', d['sol'] == 0 and d['sag'] == 0)
    ev('meboIc.dunya.x=60, meboIc.dunya.y=70, meboIc.dunya.a=0'); s.wait_for_timeout(500)
    s.mouse.move(x, y); s.mouse.down(); s.mouse.move(x, y - 60, steps=4); s.wait_for_timeout(1900); s.screenshot(path=O + '/4-engel.png')
    ok('Çarpışma freni', ev('meboIc.robot.d.engel') and ev('meboIc.dunya.y') > 14, round(ev('meboIc.dunya.y'), 1))
    b = s.locator('#dur').bounding_box(); s.mouse.up(); s.wait_for_timeout(100)
    s.mouse.move(b['x'] + 40, b['y'] + 40); s.mouse.down(); s.mouse.up(); s.wait_for_timeout(1100); s.screenshot(path=O + '/5-acil.png')
    ok('DUR robotu kilitler', ev('meboIc.robot.d.acil')); s.mouse.down(); s.mouse.up(); s.wait_for_timeout(500); ok('Kilit açılır', not ev('meboIc.robot.d.acil'))
    s.tap('[data-g=mod]'); ev('meboIc.dunya.pisteKoy()'); s.wait_for_timeout(300); s.tap('[data-m=cizgi]'); s.wait_for_timeout(1300); s.screenshot(path=O + '/6-mod.png'); ok('Çizgi modu', ev('meboIc.robot.d.mod') == 1)
    s.tap('#simGor'); s.wait_for_timeout(900); s.screenshot(path=O + '/7-oda.png')
    s.tap('#simPist'); s.wait_for_timeout(300)
    ev('meboIc.dunya.x=150, meboIc.dunya.y=110'); s.tap('[data-g=sensor]'); s.tap('#tara'); s.wait_for_timeout(2600); s.screenshot(path=O + '/8-tarama.png'); s.wait_for_timeout(4500); s.screenshot(path=O + '/9-sensor.png'); ok('Tarama biter', ev('meboIc.robot.d.mod') == 0)
    s.tap('[data-g=numara]'); s.tap('#yeniBlok'); s.wait_for_timeout(200)
    for n in (2, 4, 7): s.tap(f'.ekle [data-b="{n}"]')
    s.wait_for_timeout(400); s.screenshot(path=O + '/10-blok.png'); s.tap('#pkaydet'); s.wait_for_timeout(300); s.screenshot(path=O + '/11-numara.png')
    s.tap('#programlar [data-i="0"]'); s.wait_for_timeout(400); ok('Program çalışır', ev('meboIc.robot.d.sol') > 60 or ev('meboIc.robot.istek') is not None); s.wait_for_timeout(5000)
    for soz, bek in (('benim adım ali', 'ad'), ('nasılsın', ''), ('önünde kaç santim var', ''), ('ileri git', ''), ('sağa dön', '')):
        ev(f'meboIc.emir({json.dumps(soz)})'); s.wait_for_timeout(350); print('    “' + soz + '” → ' + s.inner_text('#soz')); s.wait_for_timeout(1300)
    ok('Adını hatırlar', ev('meboIc.kisi.ad') == 'Ali')
    s.tap('#ayarAc'); s.wait_for_timeout(500); s.screenshot(path=O + '/12-ayar.png'); ev('meboGeri()')
    s.tap('[data-g=sur]'); s.tap('#simKopar'); s.wait_for_timeout(1300); s.screenshot(path=O + '/13-koptu.png'); ok('Kopunca durur', ev('meboIc.dunya.r.guc(6)+meboIc.dunya.r.guc(9)') == 0)
    ok('Öz test', ev('meboTest()'))
    for ad, w, h in (('14-yatay', 800, 370), ('15-masaustu', 1280, 760), ('16-kucuk', 340, 600)):
        s.set_viewport_size({'width': w, 'height': h}); s.wait_for_timeout(800); s.screenshot(path=f'{O}/{ad}.png')
        tas = ev('[].filter.call(document.querySelectorAll("#uyg button, #kol"),e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}).length'); ok(ad + ' taşma yok', tas == 0, tas)
    ok('Konsolda hata yok', not hata, hata[:3]); t.close()
print('kaldı', kaldi); sys.exit(kaldi > 0)
