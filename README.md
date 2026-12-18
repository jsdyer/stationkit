# Station Kit

[Build a Canadian weather display](https://coolcode.ca/stationkit/) for a Raspberry Pi or a generic ESP32 Dev Module. Pick an Environment and Climate Change Canada (ECCC) station, set up a 128 × 64 monochrome SSD1306 and inspect or download the generated program. By Jeffrey Dyer.

<!-- coolcode:guide -->
Try Sable Island, Halifax Dockyard and Vancouver Harbour. Change the large reading to humidity, simulate a stale report and switch between Python and Arduino. Check latest requests the selected station from ECCC. Search terms and screen labels stay in this tab. The Raspberry Pi script can also run a console demo without a display.
<!-- /coolcode:guide -->

## Example and coverage

The default Sable Island observation was 4.3 °C and 76% relative humidity at 03:00 UTC on 18 December 2026. [Saved reports](web/config.json) also identify the observation provider, MSC station ID, original report filename and the later query time. Each browser example is labelled SAMPLE. The dated [station directory](web/stations.json) lists 938 SWOB stations at 03:58 UTC on 18 December 2026. These UTC dates are separate from the build date.

Search by name, code, province or territory. The MSC ID distinguishes sites sharing an aviation code. A seven-character alphanumeric MSC ID containing at least one digit can also be entered directly if missing from the directory. Confirm the site with **Check latest**. That button sends the ID to [MSC GeoMet](https://api.weather.gc.ca/collections/swob-realtime). Leaving the browser open does not repeatedly query the weather service. Downloads, searches and previews run locally. Shared CoolCode navigation and aggregate page counting use the tool ID. Nothing in the builder asks for network credentials.

Reports use the newest result in the on-demand query sorted by date. Reporting intervals and fields vary. A directory listing does not ensure coverage or recent data. The browser rejects mismatched station IDs, missing or implausible temperatures, wrong temperature units and dates over five minutes in the future. Humidity outside 0–100% or missing displays as two dashes. OBS marks a recent report. STALE marks readings at least two hours old. The simulation switch only affects the preview. After a failed update the board shows ERROR or STALE, preserving any previous observation time. CLOCK indicates a clock discrepancy on a retained reading. Keep the device clock synchronized. This is a hobby project, unsuitable for safety decisions.

The display shows temperature in Celsius or Fahrenheit (°F = °C × 1.8 + 32) to one decimal and humidity rounded to a whole percent. The custom five-by-seven font and layout are shared across both programs and the preview. The board's offline demo uses fixed synthetic values of 12.5 °C and 64% at 12:00 UTC on 1 January 2026 for any label. Live mode fetches new observations directly from ECCC at the chosen interval. Check third-party credits in the terminal or serial monitor.

## Wiring and first run

Use a **3.3 V compatible**, four-pin SSD1306 I²C module with onboard reset. Check your board's labels and address before connecting, with power disconnected. Choose the matching 0x3C or 0x3D address in the builder.

| Display | Raspberry Pi 40-pin header | Generic ESP32 Dev Module |
|---|---|---|
| GND | Pin 6, GND | GND |
| VCC | Pin 1, 3.3 V | 3V3 |
| SDA | Pin 3, GPIO 2 | GPIO 21 |
| SCL | Pin 5, GPIO 3 | GPIO 22 |

See [Adafruit OLED wiring](https://learn.adafruit.com/monochrome-oled-breakouts/python-wiring) and [Espressif I²C](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html). Board variants can have different pin assignments.

### Raspberry Pi

Download station.py into a local folder. With Python 3.10 or newer, the first two commands work even without display libraries. On Raspberry Pi OS enable I²C through raspi-config and reboot if prompted before connecting a screen. Run the following commands from that folder.

```sh
python3 station.py --demo --console
python3 station.py --once --console
python3 -m venv --system-site-packages .venv
. .venv/bin/activate
python -m pip install adafruit-blinka adafruit-circuitpython-ssd1306
python station.py --demo
python station.py
```

The normal mode runs until Ctrl+C. If the module stays dark, check its I²C address and power. Check system time with [Clock Drift](https://coolcode.ca/clockdrift/).

### ESP32

Download station.ino, open it in Arduino IDE and accept the matching folder name. Install Espressif ESP32 3.x and select ESP32 Dev Module. Install ArduinoJson 7, Adafruit SSD1306, Adafruit GFX and Adafruit BusIO. Upload once in DEMO mode. For live mode, add your Wi-Fi SSID and password in the local copy only, set DEMO to false and upload again. Keep that modified sketch private. ESP32 uses pool.ntp.org and time.google.com for UTC and the Espressif certificate bundle to verify GeoMet HTTPS connections. Use the serial monitor at 115200 baud for diagnostic messages.

Both demo and network builds compiled and linked using ESP32 core 3.3.7, ArduinoJson 7.3.2, Adafruit GFX 2.0.1, BusIO 1.17.4 and SSD1306 2.5.18. The Raspberry Pi script was checked with real GeoMet data in console mode and simulated OLED rendering. Physical displays and boards were not available for this release test.

## Expand or customize

Change `web/config.json` for the starting station, saved reports, board polling choices and stale threshold in minutes. For example, add 45 to intervals and select it in the builder. Keep all time settings as integers in the range 15–1440. The selected interval belongs to the exported program. Set defaultId to an ID represented in the directory and the samples. Retain earlier samples and their timestamps. Add a sample by opening a station’s GeoMet query and copying the response timeStamp, features[0].id and features[0].properties into a new object with keys checked, report and properties. Check units, observed time, geography and attribution. Update sample assertions for an intentional change of default.

To update the directory, download one full edition and pack it. The packer rejects incomplete pagination, duplicate IDs and malformed names or IDs before replacing the file.

```sh
curl --fail --show-error 'https://api.weather.gc.ca/collections/swob-stations/items?f=json&limit=10000' -o /tmp/stationkit-directory.json
python3 scripts/pack_stations.py /tmp/stationkit-directory.json
git diff --stat web/stations.json
```

Review changes, counts and dates before publishing. The static site has no scheduled collector, credentials, guard or watchdog dispatch. Automatic weather refresh runs only on a board executing the live program. Editing the UI or the firmware templates requires a normal build and publish. Existing downloads must be regenerated and reinstalled to pick up changes.

## Test and publish

Use Python 3.12 and Node 24. Browser tests use Playwright only in development and CI.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Check the example, a second station and both downloads on desktop and mobile. Keep dist out of Git. Push tested source to main with Pages set to GitHub Actions. The Pages workflow publishes only after tests pass. Verify the published site and coordinate guide, catalogue, public registration and sitemap updates with the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md).

## Sources

Contains information licenced under the [Data Server End-use Licence of Environment and Climate Change Canada](https://eccc-msc.github.io/open-data/licence/readme_en/). Data source is Environment and Climate Change Canada and the observation provider identified per record, including DND for Halifax Dockyard. Additional provider notices are shown with returned data.

- [GeoMet SWOB station catalogue](https://api.weather.gc.ca/collections/swob-stations)
- [SWOB in situ observations](https://eccc-msc.github.io/open-data/msc-data/obs_station/readme_obs_insitu_en/)
- [GeoMet API filtering and sorting](https://eccc-msc.github.io/open-data/msc-geomet/ogc_api_en/)
- [Espressif HTTPS client](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/protocols/esp_http_client.html)
