"""Exercise the local demo with real synthetic data. Run python frontend/scripts/smoke.py."""
from contextlib import contextmanager
from pathlib import Path
import os
import queue
import re
import shutil
import subprocess
import tempfile
import threading
import time
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

FRONTEND = Path(__file__).resolve().parents[1]
ARTIFACTS = FRONTEND.parent / ".prayas" / "browser"


@contextmanager
def demo():
    ARTIFACTS.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=ARTIFACTS, ignore_cleanup_errors=True) as tmp:
        server = subprocess.Popen(
            [shutil.which("npm.cmd" if os.name == "nt" else "npm"), "run", "demo"],
            cwd=FRONTEND,
            env={**os.environ, "PRAYAS_SMOKE_DB": str(Path(tmp) / "smoke.db")},
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            errors="replace",
            start_new_session=os.name != "nt",
        )
        output = queue.Queue()

        def collect():
            for line in server.stdout:
                print(line, end="", flush=True)
                output.put(line)
            output.put(None)

        threading.Thread(target=collect, daemon=True).start()
        try:
            timeout = time.monotonic() + 100
            while time.monotonic() < timeout:
                line = output.get(timeout=max(1, timeout - time.monotonic()))
                if line is None:
                    raise RuntimeError("Demo stopped during startup")
                if re.fullmatch(r"http://127\.0\.0\.1:\d+/", line.strip()):
                    yield line.strip()
                    return
            raise TimeoutError("Local demo verification timed out")
        finally:
            if server.poll() is None:
                server.stdin.close()
                server.wait(timeout=15)


def check_sign_in(browser, origin):
    """Compare each displayed role to the authenticated identity behind Vite."""
    context = browser.new_context()
    try:
        path = origin + "api/v1/auth/"
        options = context.request.get(path + "demo-accounts").json()
        assert len(options) == 5
        for option in options:
            result = context.request.post(path + "demo-token", data={"username": option["username"]})
            assert result.ok, (option["role"], result.status)
            auth = {"Authorization": "Bearer " + result.json()["access_token"]}
            profile = context.request.get(path + "me", headers=auth)
            assert profile.ok and profile.json()["role"] == option["role"]
        assert context.request.post(path + "demo-token", data={"username":"non-demo"}).status == 403
        assert context.request.get(path + "me").status == 401
        print("All five demo identities and denied cases passed via the frontend proxy.", flush=True)
    finally:
        context.close()


def exercise(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    page.set_default_timeout(35000)
    expect.set_options(timeout=16000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda route: route.continue_()
               if urlparse(route.request.url).hostname == "127.0.0.1" else route.abort())

    def snapshot(name):
        page.screenshot(path=ARTIFACTS / f"{name}-{width}.png", full_page=True)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), name

    try:
        page.goto(url, wait_until="domcontentloaded", timeout=90000)
        expect(page.locator("#demo-user")).to_be_visible()
        expect(page.locator("#demo-user option").nth(4)).to_be_attached()
        snapshot("login")
        page.locator("#demo-user").select_option(
            value=page.locator('#demo-user option[data-role="central_analyst"]').get_attribute("value")
        )
        page.get_by_role("button", name="Development sign-in").press("Enter")
        bands = page.get_by_role("region", name="District coverage distribution")
        group = bands.locator("button[aria-pressed]").first
        group.press("Enter")
        expect(group).to_have_attribute("aria-pressed", "true")
        bands.get_by_role("button", name="Show all districts").press("Enter")
        expect(group).to_have_attribute("aria-pressed", "false")
        expect(page.locator("nav a[href='#/settings']")).to_have_count(0)
        page.evaluate("location.hash = '/settings'")
        expect(page.get_by_role("alert")).to_contain_text("Your role cannot access this page")
        page.evaluate("location.hash = '/home'")
        expect(group).to_be_visible()
        watch = page.get_by_role("region",name="Saturation watch")
        expect(watch).to_be_attached()
        watch.get_by_label("Compare against").select_option("national")
        expect(watch).to_contain_text("National mean")
        watch.get_by_label("Compare against").select_option("state")
        watch.get_by_label("Check a district").select_option("0812")
        expect(watch).to_contain_text("Saturated")
        expect(watch).to_contain_text("96.5")
        snapshot("home")
        menu = page.get_by_role("button", name="Open menu")
        if menu.is_visible():
            menu.click()
        page.get_by_role("link", name="Scheme explorer").press("Enter")
        table = page.locator("table").filter(has=page.get_by_text("Gap to target", exact=False)).first
        table.get_by_role("button", name="Gap to target").press("Enter")
        expect(table.locator("th[aria-sort]")).to_have_attribute("aria-sort", "ascending")
        search = page.locator("#district-filter")
        search.fill("zz-no-match")
        expect(table.locator("tbody button")).to_have_count(0)
        search.fill("Jaipur")
        expect(table.locator("tbody button")).to_have_count(1)
        expect(page.locator("#district-details")).to_contain_text("Jaipur")
        expect(page.get_by_label("Forecast district").locator("option:checked")).to_contain_text("Jaipur")
        chart = page.locator('[aria-label="District chart"]')
        expect(chart.locator("svg rect, svg path").first).to_be_attached()
        page.get_by_role("button", name="Clear filters").press("Enter")
        expect(table.locator("tbody button").nth(1)).to_be_visible()
        expect(chart).to_contain_text(re.compile(r"103(?:\.0+)?%"))
        table.locator("tbody button").nth(1).press("Enter")
        selected = table.locator("tbody button[aria-pressed=true]").first.locator("span").first.inner_text()
        expect(page.locator("#district-details")).to_contain_text(selected)
        expect(page.get_by_label("Forecast district").locator("option:checked")).to_contain_text(selected)
        page.get_by_label("Forecast district").select_option(label=next(
            choice for choice in page.get_by_label("Forecast district").locator("option").all_text_contents()
            if choice.startswith("Jaipur")
        ))
        expect(page.locator("#district-details")).to_contain_text("Jaipur")
        slider = page.get_by_role("slider", name="Forecast slope adjustment")
        slider.press("ArrowRight")
        expect(slider).to_have_value("0.5")
        page.get_by_role("button", name="Reset slope").press("Enter")
        expect(slider).to_have_value("0")
        snapshot("explorer")
        def navigate(name):
            if menu.is_visible():
                menu.click()
            page.get_by_role("link", name=name, exact=True).press("Enter")

        navigate("Coverage trends")
        expect(page.get_by_role("heading", name="Quarterly coverage")).to_be_visible(timeout=45000)
        expect(page.get_by_role("heading", name="Quarterly evidence")).to_be_visible()
        page.get_by_role("button", name="Districts", exact=True).click()
        expect(page.get_by_role("heading", name="Quarterly coverage")).to_be_visible(timeout=45000)
        area = page.get_by_label("Add a district")
        area.select_option(index=1)
        page.get_by_role("button", name="Add", exact=True).click()
        expect(page.get_by_role("heading", name="Projected growth drivers")).to_be_visible(timeout=35000)
        page.get_by_role("slider").first.press("ArrowRight")
        expect(page.get_by_text("Projected growth difference",exact=False).first).to_be_visible()
        snapshot("trends")
        navigate("Scheme saturation")
        expect(page.get_by_role("heading", name="Scheme relationship heatmap")).to_be_visible(timeout=45000)
        heat = page.get_by_role("region", name="Quarterly coverage heatmap")
        expect(heat.locator("svg").first).to_be_attached()
        page.locator("select").filter(has=page.locator('option[value="pair"]')).select_option("pair")
        expect(page.get_by_role("heading", name="Scheme relationship heatmap")).to_be_visible()
        page.get_by_role("slider").first.press("ArrowRight")
        page.locator(".guide-action").click()
        expect(page.get_by_role("dialog")).to_contain_text("Scheme saturation")
        page.keyboard.press("Escape")
        page.get_by_text("Exact quarterly readings and sample sizes").click()
        expect(page.locator("details table tbody tr").first).to_be_visible()
        snapshot("saturation")
        navigate("District analysis")
        page.get_by_role("button", name="Flagged only").press("Enter")
        expect(page.get_by_role("button", name="Flagged only")).to_have_attribute("aria-pressed", "true")
        expect(page.get_by_role("heading", name="Reporting history")).to_be_visible()
        snapshot("district")
        navigate("Relationships")
        pairs = page.locator("table tbody button")
        before = page.locator("h3").first.inner_text()
        pairs.nth(1).press("Enter")
        expect(page.locator("h3").first).not_to_have_text(before)
        snapshot("relationships")
        navigate("Benchmarks")
        page.get_by_role("button", name="Weighted score").press("Enter")
        snapshot("benchmarks")
        navigate("Model evaluation")
        expect(page.get_by_role("heading", name="Forecast validation")).to_be_visible()
        expect(page.locator("#content").get_by_role("alert")).to_have_count(0)
        snapshot("evaluation")
        navigate("Data quality")
        expect(page.get_by_role("region", name="Quality by district").locator("tbody tr").first).to_be_visible()
        snapshot("quality")
        navigate("Data catalog")
        period = page.get_by_placeholder("2025-Q4")
        period.fill("2025-Q3")
        page.get_by_role("button", name="Apply quarter").press("Enter")
        expect(page.get_by_text("2025-Q3", exact=True).first).to_be_visible()
        period.fill("")

        issues = page.get_by_role("button", name="Quality issues")
        issues.press("Enter")
        expect(issues).to_have_attribute("aria-pressed", "true")
        official = page.get_by_role("region", name="Official rural tap coverage")
        expect(official.locator("tbody tr")).to_have_count(34)
        water = page.get_by_role("searchbox", name="Find state or UT")
        water.fill("Rajasthan")
        expect(official.locator("tbody tr")).to_have_count(1)
        expect(official).to_contain_text("57.55%")
        expect(official).to_contain_text("46.65")
        water.fill("")
        snapshot("catalog")
        if menu.is_visible():
            menu.click()
        page.get_by_role("button", name="Sign out", exact=True).press("Enter")
        expect(page.locator("#demo-user")).to_be_visible()
        if width > 1000:
            page.locator("#demo-user").select_option(value="admin")
            page.get_by_role("button", name="Development sign-in").press("Enter")
            navigate("Register scheme")
            register = page.get_by_role("button", name="Preview definitions")
            expect(register).to_be_visible()
            assert register.is_enabled()
            snapshot("onboarding")
            navigate("Access settings")
            expect(page.get_by_role("heading", name="Dataset permissions")).to_be_visible()
            snapshot("access")
            navigate("Data review")
            expect(page.get_by_role("heading", name="Stage observations")).to_be_visible()
            snapshot("review")
            page.get_by_role("button", name="Sign out", exact=True).press("Enter")
            expect(page.locator("#demo-user")).to_be_visible()

        assert not errors, errors
        print(f"PASS {width}px", flush=True)
    except Exception:
        print(page.locator("body").inner_text()[:850], errors, flush=True)
        page.screenshot(path=ARTIFACTS / f"failure-{width}.png", timeout=8000)
        raise
    finally:
        page.close()


if __name__ == "__main__":
    with demo() as origin, sync_playwright() as playwright:
        chrome = playwright.chromium.launch(channel="chrome")
        try:
            check_sign_in(chrome, origin)
            for viewport in [1440, 390]:
                exercise(chrome, origin, viewport)
        finally:
            chrome.close()
