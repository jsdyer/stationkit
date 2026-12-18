"""Exercise the built project at a project subpath, offline."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os, shutil, tempfile, threading, json, subprocess, sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "stationkit")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width":1280, "height":1000})
                errors, queries = [], []
                page.on("pageerror", lambda error: errors.append(str(error)))
                cfg = json.loads((ROOT/"dist/config.json").read_text())
                def intercept(route):
                    queries.append(route.request.url)
                    prop = next(x['properties'] for x in cfg['samples'] if x['properties']['msc_id-value']=='8202240')
                    if '8202240' in route.request.url:
                        route.fulfill(json={'features':[{'properties':prop}]},headers={'Access-Control-Allow-Origin':'*'})
                    else:
                        route.fulfill(json={'features':[]},headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://api.weather.gc.ca/**',intercept)
                url=f"http://127.0.0.1:{server.server_port}/stationkit/"
                page.goto(url)
                page.set_default_timeout(7000)
                page.wait_for_selector('#download:enabled')
                assert '4.3C' in page.locator('#readout').inner_text() and not queries
                page.screenshot(path=str(screenshots/"desktop.png"),full_page=True)
                page.locator('#search').fill('Halifax')
                page.locator('#station').select_option('8202240')
                page.locator('#label').fill('my screen')
                page.locator('#unit').select_option('F')
                page.locator('#poll').select_option('60')
                page.locator('#age').check()
                assert 'STALE' in page.locator('#readout').inner_text() and not queries
                page.locator('#refresh').click()
                page.get_by_text("Latest report",exact=True).wait_for()
                assert len(queries)==1 and '8202240' in queries[0] and 'screen' not in queries[0]
                assert '40.1F' in page.locator('#readout').inner_text()
                with page.expect_download() as download:
                    page.locator('#download').click()
                result=download.value
                assert result.suggested_filename=='station.py'
                script=result.path().read_text()
                assert 'MY SCREEN' in script and '3600, 7200' in script and '8202240' in script
                output=subprocess.check_output([sys.executable,str(result.path()),'--demo','--console'],text=True)
                assert '54.5F' in output and '64%' in output
                page.locator('#search').fill('!<<<script>bad</script>')
                assert page.locator('#download').is_disabled()
                page.locator('#search').fill('123AB90')
                page.locator('#refresh').click()
                page.locator('#feedback[data-error="true"]').wait_for()
                assert 'Demo values' in page.locator('#kind').text_content()
                for width in [820,390,320]:
                    page.set_viewport_size({'width':width, 'height':844})
                    page.get_by_role('button',name='Vancouver Harbour').click()
                    page.locator('#board').select_option('esp')
                    page.locator('#hero').select_option('rh')
                    page.locator('#address').select_option('0x3D')
                    assert '95%' in page.locator('#readout').inner_text()
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
                    if width==390:
                        page.screenshot(path=str(screenshots/"mobile.png"),full_page=True)
                with page.expect_download() as download:
                    page.locator('#download').click()
                result=download.value
                assert result.suggested_filename=='station.ino'
                sketch=result.path().read_text()
                assert '1108446' in sketch and '0x3D' in sketch and 'esp_crt_bundle_attach' in sketch
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()


if __name__=='__main__':
    main()
