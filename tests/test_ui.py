"""Run the offline interaction checks using disposable headless Firefox profiles."""
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREFERENCES = """
user_pref("browser.dom.window.dump.enabled", true);
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("toolkit.telemetry.enabled", false);
user_pref("app.update.enabled", false);
user_pref("browser.shell.checkDefaultBrowser", false);
"""
PRELUDE = """
<script>
Date.now = () => Date.parse('2026-12-18T08:35:00+05:30')
let fetchCount = 0
window.fetch = () => { fetchCount++; throw Error("Unexpected network call") }
</script>
"""


def run(firefox, width, sample=False):
    with tempfile.TemporaryDirectory() as folder:
        directory = Path(folder).resolve()
        profile = directory / 'profile'
        profile.mkdir()
        (profile / 'user.js').write_text(PREFERENCES)
        html = (ROOT / ('demo/FogSense-sample.html' if sample else 'index.html')).read_text()
        checks = (ROOT / 'tests' / ('test_sample.js' if sample else 'test_ui.js')).read_text()
        page = directory / 'check.html'
        page.write_text(html.replace('</head>', PRELUDE + '</head>', 1)
                        .replace('</body>', '<script>\n' + checks + '\n</script></body>'))
        env = dict(os.environ, HOME=folder, XDG_RUNTIME_DIR=folder, MOZ_CRASHREPORTER_DISABLE='1',
                   MOZ_HEADLESS='1', MOZ_NO_REMOTE='1')
        cmd = [firefox, '--profile', str(profile), '--window-size', f'{width},800',
               '--screenshot', str(directory / 'test.png'), page.as_uri()]
        # Wait for the assertion report itself. Some Firefox builds keep the
        # profile open during shutdown even after completing the screenshot.
        log = directory / 'browser.log'
        with log.open('wb') as stream, subprocess.Popen(
                cmd, env=env, stdout=stream, stderr=subprocess.STDOUT) as browser:
            try:
                deadline = time.monotonic() + 30
                while time.monotonic() < deadline:
                    output = log.read_text(errors='replace')
                    messages = [line for line in output.splitlines() if line.startswith('FogSense UI')]
                    if messages or browser.poll() is not None:
                        break
                    time.sleep(0.2)
                if messages != [f'FogSense UI passed at {width}px']:
                    raise RuntimeError(messages or output[-1500:] or 'No browser test result')
                print('Sample' if sample else 'Root', messages[0], flush=True)
            finally:
                try:
                    browser.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    browser.terminate()
                    try:
                        browser.wait(timeout=2)
                    except subprocess.TimeoutExpired:
                        browser.kill()


if __name__ == '__main__':
    binary = os.environ.get('FIREFOX_BIN') or shutil.which('firefox')
    if not binary:
        raise SystemExit('Set FIREFOX_BIN to the Firefox executable for this optional test.')
    for width in (320, 360, 768, 1280):
        run(binary, width)
        run(binary, width, sample=True)
