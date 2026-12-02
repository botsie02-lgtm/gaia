"""Optional domain browser checks; requires Python Playwright and Chromium.
Serve the exact preview HTML/CSS and tsc-emitted JS without installing Vite.
Run from repository root after the documented domain compilation.
"""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
COMPILED = ROOT / '.gd001-interface-test'

def preview_html():
    # Inline the exact compiled modules and stylesheet for an offline browser test.
    def data_module(source):
        return 'data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
    model=data_module((COMPILED/'model.js').read_text())
    fixtures=data_module((COMPILED/'fixtures.js').read_text().replace('./model.js',model))
    components=data_module((COMPILED/'components.js').read_text().replace('./model.js',model).replace('./fixtures.js',fixtures))
    return (ROOT/'gd001/interface/index.html').read_text().replace(
        '<link rel="stylesheet" href="/src/game/interface/interface.css">',
        '<style>'+(ROOT/'src/game/interface/interface.css').read_text()+'</style>').replace(
        '/src/game/interface/components.ts',components)


def luminance(hex_color):
    rgb = [int(hex_color[i:i+2], 16)/255 for i in (1,3,5)]
    linear = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in rgb]
    return sum(a*b for a,b in zip(linear,(.2126,.7152,.0722)))


def contrast(a,b):
    high,low = sorted((luminance(a),luminance(b)), reverse=True)
    return (high+.05)/(low+.05)


def run():
    assert (COMPILED/'components.js').is_file(), 'Compile interface first'
    captures=os.environ.get('GAIA_INTERFACE_SCREENSHOTS')
    if captures:
        Path(captures).mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        executable=os.environ.get('CHROMIUM_PATH')
        browser=pw.chromium.launch(**({'executable_path':executable} if executable else {}),args=['--no-sandbox'])
        errors=[]
        page=browser.new_page(viewport={'width':1280,'height':900})
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.set_content(preview_html(),wait_until='load')
        page.get_by_role('heading',name='Field journal').wait_for()
        for width in (320,768,1280):
            page.set_viewport_size({'width':width,'height':900})
            for scale in ('1','1.25','1.5'):
                page.get_by_label('Interface text scale').select_option(scale)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,scale)
                assert page.evaluate('''Array.from(document.querySelectorAll('.gi-root button:not(:disabled), .gi-root select, .gi-root input')).every(e=>e.getBoundingClientRect().height>=44)'''),(width,scale)
                print(f'PASS layout {width}px / {scale} text scale')
            page.get_by_label('Interface text scale').select_option('1')
            if captures:
                page.screenshot(path=str(Path(captures)/f'gaia-interface-{width}.png'),full_page=True)
        # Native keyboard activation and stable selection focus.
        first=page.locator('[data-object-id="31"]')
        page.get_by_label('Information mode').focus()
        page.keyboard.press('Tab')
        assert page.get_by_label('Interface text scale').evaluate('(e)=>e===document.activeElement')
        first.focus();page.keyboard.press('Space')
        assert first.get_attribute('aria-pressed')=='true'
        assert first.evaluate('(e)=>e===document.activeElement')
        assert first.evaluate('(e)=>getComputedStyle(e).outlineStyle')=='solid'
        assert '3 prototype units' in page.locator('[data-inspector]').inner_text()
        page.locator('[data-object-id="32"]').click()
        assert '0 kg' in page.locator('[data-inspector]').inner_text()
        page.locator('[data-object-id="41"]').click()
        assert 'Unknown' in page.locator('[data-inspector]').inner_text()
        page.locator('[data-object-id="52"]').click()
        assert 'Remembered' in page.locator('[data-inspector]').inner_text()
        page.locator('[data-object-id="53"]').click()
        assert 'not proof' in page.locator('[data-inspector]').inner_text()
        print('PASS keyboard, focus, selection, zero, unknown and dated evidence')
        assert '0.75 kg' in page.locator('[data-inventory]').inner_text()
        assert '20 °C' in page.locator('[data-inventory]').inner_text()
        assert 'Unavailable' in page.locator('[data-skills]').inner_text()
        assert 'not joules' in page.locator('[data-hud]').inner_text()
        assert 'Physical energy (J)' in page.locator('[data-hud]').inner_text()
        assert 'Unknown — no measured energy supplied' in page.locator('[data-hud]').inner_text()
        summary=page.locator('[data-inventory] summary')
        summary.focus();page.keyboard.press('Enter')
        assert not page.locator('[data-inventory] details').evaluate('(e)=>e.open')
        page.locator('[data-object-id="32"]').click()
        assert not page.locator('[data-inventory] details').evaluate('(e)=>e.open')
        assert page.locator('[data-mode] option[value="player"]').evaluate('(e)=>e.disabled')
        assert page.locator('[data-object-id="99"]').count()==0
        page.get_by_label('Information mode').select_option('observer')
        page.locator('[data-object-id="99"]').click()
        assert 'Remote stone deposit' in page.locator('[data-inspector]').inner_text()
        page.get_by_label('Information mode').select_option('prototype')
        assert page.locator('[data-object-id="99"]').count()==0
        assert 'Remote stone deposit' not in page.locator('main').inner_text()
        assert 'No object selected' in page.locator('[data-inspector]').inner_text()
        print('PASS mode isolation, unsupported player, units and skill labels')
        first.click();page.get_by_role('button',name='Step +1').click()
        assert 'Fixture tick 121' in page.locator('[data-clock]').inner_text()
        page.get_by_role('button',name='Step +1').click()
        assert first.count()==0 and 'No object selected' in page.locator('[data-inspector]').inner_text()
        page.get_by_label('Fixture seed').fill('42')
        page.get_by_role('button',name='Reset fixture').click()
        assert 'Fixture tick 120' in page.locator('[data-clock]').inner_text()
        assert 'Unavailable' in page.locator('[data-hud]').inner_text()
        assert '0 prototype units' in page.locator('[data-inventory]').inner_text()
        page.get_by_label('Replay ticks / second').select_option('60')
        assert 'Fixture tick 120' in page.locator('[data-clock]').inner_text()
        page.get_by_role('button',name='Resume replay').click()
        page.wait_for_function("document.querySelector('[data-clock]').textContent.includes('Fixture tick 123')")
        assert page.get_by_role('button',name='Step +1').is_disabled()
        assert 'No simulation was advanced' in page.locator('[data-status]').inner_text()
        print('PASS step, reset, speed, finite replay and selection invalidation')
        colors=page.locator('.gi-root').evaluate('''e=>Object.fromEntries(['ground','panel','inset','ink','muted','border','accent','forest','focus'].map(k=>[k,getComputedStyle(e).getPropertyValue('--gi-'+k).trim()]))''')
        for fg in ('ink','muted','accent','forest'):
            for bg in ('ground','panel','inset'):
                ratio=contrast(colors[fg],colors[bg]);assert ratio>=4.5,(fg,bg,ratio)
        for bg in ('ground','panel','inset'):
            assert contrast(colors['border'],colors[bg])>=3
            assert contrast(colors['focus'],colors[bg])>=3
        for fg in ('ink','muted','accent'):
            assert contrast(colors[fg],'#30453b')>=4.5
        print('PASS WCAG AA token contrast: text >=4.5:1; controls/focus >=3:1')
        assert not errors,errors
        print('PASS no uncaught browser exceptions')
        browser.close()

if __name__=='__main__':
    run()
