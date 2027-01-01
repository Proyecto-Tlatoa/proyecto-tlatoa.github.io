"""Pruebas de integridad PWA (pages/), paridad 1:1, cero dependencias, accesibilidad y regla <400 líneas."""

import json
import unittest
from pathlib import Path

from tools.sync_frontends import SHARED_CSS, SHARED_UI_JS, check as check_parity

ROOT_DIR = Path(__file__).resolve().parent.parent


class PagesAndQualityTest(unittest.TestCase):
    def test_app_files_strictly_under_400_lines(self):
        oversized = []
        for path in (ROOT_DIR / "app").rglob("*"):
            if path.is_file() and path.suffix in (".py", ".html"):
                line_count = len(path.read_text(encoding="utf-8").splitlines())
                if line_count >= 400:
                    oversized.append(f"{path.relative_to(ROOT_DIR)}: {line_count}")
        self.assertEqual(oversized, [], f"Archivos en app/ con >=400 líneas: {oversized}")

    def test_zero_external_dependencies_and_parity(self):
        errors = check_parity()
        self.assertEqual(errors, [], f"Errores de paridad/dependencias: {errors}")

    def test_pages_build_artifacts_and_sw_cache_versioning(self):
        for rel in (
            "pages/data/search_index.json",
            "pages/data/mexico_paths.json",
            "pages/data/estados.json",
            "pages/data/explorador_index.json",
            "pages/data/comisiones.json",
            "pages/data/presidentes.json",
            "pages/site.webmanifest",
            "assets/site.webmanifest",
            "pages/assets/icons/icon-192.png",
            "pages/assets/icons/icon-512.png",
            "pages/assets/icons/apple-touch-icon-180.png",
        ):
            self.assertTrue((ROOT_DIR / rel).exists(), f"Falta {rel}")

        data = json.loads((ROOT_DIR / "pages" / "data" / "search_index.json").read_text(encoding="utf-8"))
        self.assertGreater(len(data), 15000)
        for key in ("s", "n", "p", "c", "r", "e", "k", "a"):
            self.assertIn(key, data[0])

        paths_data = json.loads((ROOT_DIR / "pages" / "data" / "mexico_paths.json").read_text(encoding="utf-8"))
        self.assertEqual(len(paths_data), 32)

        sw_txt = (ROOT_DIR / "pages" / "sw.js").read_text(encoding="utf-8")
        self.assertRegex(sw_txt, r"const CACHE_NAME = 'tlatoa-pages-[0-9a-f]{10}';")
        for css_name in SHARED_CSS:
            self.assertIn(f"./assets/css/{css_name}", sw_txt)
        for js_name in SHARED_UI_JS:
            self.assertIn(f"./assets/js/ui/{js_name}", sw_txt)
        self.assertNotIn("vendor/bootstrap", sw_txt)

        json.loads((ROOT_DIR / "pages" / "site.webmanifest").read_text(encoding="utf-8"))
        root_mf = json.loads((ROOT_DIR / "assets" / "site.webmanifest").read_text(encoding="utf-8"))
        shortcut_urls = [s.get("url") for s in root_mf.get("shortcuts", [])]
        self.assertNotIn("/alcaldes", shortcut_urls)

    def test_accessibility_tokens_in_shell(self):
        for html_path in (ROOT_DIR / "app" / "templates" / "portal.html", ROOT_DIR / "pages" / "index.html"):
            txt = html_path.read_text(encoding="utf-8")
            for required_token in (
                "skip-link",
                'aria-live="polite"',
                'aria-pressed=',
                'role="contentinfo"',
                "viewport-fit=cover",
                'id="detailDialog"',
                'id="spotlightDialog"',
                'id="reportDialog"',
                'id="downloadsDialog"',
                'id="btnThemeToggle"',
            ):
                self.assertIn(required_token, txt, f"Falta {required_token} en {html_path.name}")


if __name__ == "__main__":
    unittest.main()
