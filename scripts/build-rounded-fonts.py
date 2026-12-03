"""Rebuild the website faces from the pinned inputs in docs/agent/FONT_SOURCES.md."""

import argparse
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = Path("public/fonts/rounded")
RECORD = Path("assets/typography/rounded-font-inputs.json")
MANIFEST = Path("assets/typography/font-manifest.json")
CSS = Path("app/typography/font-faces.css")
WEIGHTS = (400, 700)
SHARD_SIZE = 2200
FACE_GROUPS = (
    ("en", "nunito", "Nunito"),
    ("ko", "nanum-square-round", "NanumSquareRound"),
    ("ja", "zen-maru-gothic", "Zen Maru Gothic"),
    ("zh-CN", "resource-han-rounded-cn", "Resource Han Rounded CN"),
    ("zh-TW", "chiron-goround-tc", "Chiron GoRound TC"),
)
DESKTOP_DATE_GLYPHS = {
    "ja": "年月日月火水木金土曜日",
    "zh-CN": "年月日星期周一二三四五六七八九十零天",
    "zh-TW": "年月日星期週一二三四五六七八九十零天",
}


def unicode_ranges(points):
    ranges = []
    for point in sorted(points):
        if ranges and ranges[-1][1] + 1 == point:
            ranges[-1][1] = point
        else:
            ranges.append([point, point])
    return ", ".join(f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}"
                     for start, end in ranges)


def unroll_ranges(ranges):
    result = set()
    for start, end in re.findall(r"U\+([0-9a-f]+)(?:-([0-9a-f]+))?", ranges, re.I):
        result.update(range(int(start, 16), int(end or start, 16) + 1))
    return result


def characters(text):
    return {ord(c) for c in text if ord(c) > 127}


def website_characters():
    result = set()
    for file in (ROOT / "app").rglob("*"):
        if file.suffix in {".ts", ".tsx", ".json"}:
            result.update(characters(file.read_text(encoding="utf-8")))
    return result


def desktop_characters(locale):
    labels = (ROOT / "app/i18n/desktopMessages.ts").read_text(encoding="utf-8")
    identifier = locale.replace("-", "_").upper()
    menu = labels.split(f"const {identifier}_DESKTOP_MESSAGES:", 1)[1].split("\n};", 1)[0]
    literal = locale if locale == "ja" else json.dumps(locale)
    appearance = next(line for line in labels.splitlines() if f"{literal}: {{ textSize" in line)
    punctuation = set(range(0x3000, 0x3040)) | set(range(0xFF00, 0xFFF0))
    # Keep kana and combining kana marks together for shapers.
    if locale == "ja":
        punctuation.update(range(0x3040, 0x3100))
        punctuation.update(range(0x31F0, 0x3200))
    # Date and weekday glyphs come from Intl rather than the source catalogs.
    return characters(menu + appearance + DESKTOP_DATE_GLYPHS[locale]) | punctuation


def regional_shards(coverage, desktop, site):
    core = coverage & desktop
    yield "desktop", core
    remainder = coverage - core
    site_text = remainder & site
    yield "site", site_text
    extra = sorted(remainder - site_text)
    for index in range(0, len(extra), SHARD_SIZE):
        yield f"extended-{index // SHARD_SIZE + 1:02}", set(extra[index:index + SHARD_SIZE])


def build_subset(source, weight, codepoints):
    font = TTFont(source, recalcTimestamp=False, lazy=True)
    options = subset.Options(
        layout_features=["*"],
        name_IDs=["*"],
        name_languages=["*"],
        retain_all_variation_sequences=True,
        recalc_timestamp=False,
    )
    select = subset.Subsetter(options)
    select.populate(unicodes=codepoints)
    select.subset(font)
    if "fvar" in font:
        instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=True)
    assert font["OS/2"].usWeightClass == weight
    assert set(font.getBestCmap()) == codepoints, "font subsetting changed the selected cmap"
    font.flavor = "woff2"
    buffer = BytesIO()
    font.save(buffer)
    font.close()
    return buffer.getvalue()


def build_regional_faces(filename, locale, weight, latin, desktop, site):
    with TTFont(filename, lazy=True) as font:
        coverage = set(font.getBestCmap()) - latin
    result = []
    for shard, points in regional_shards(coverage, desktop, site):
        if points:
            data = build_subset(filename, weight, points)
            result.append((f"{shard}-{weight}", points, data))
    print(f"{locale} {weight}: {len(coverage)} regional codepoints in {len(result)} faces", flush=True)
    return result


def verify_inputs(inputs, group):
    for source in [group["license"], *group["sources"]]:
        path = inputs / source["file"]
        assert sha256(path.read_bytes()).hexdigest() == source["sha256"], f"Source bytes differ: {path}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path, help="directory containing the pinned inputs")
    parser.add_argument("output", type=Path, help="empty staging directory for generated files")
    parser.add_argument("--jobs", type=int, default=3, help="parallel regional weight builds")
    args = parser.parse_args()
    if args.output.exists() and any(args.output.iterdir()):
        parser.error("output must be empty so removed shards cannot remain in the output")

    groups = json.loads((ROOT / RECORD).read_text(encoding="utf-8"))
    for group in groups.values():
        verify_inputs(args.inputs, group)

    assets = []
    licenses = []
    css = ["/* Generated by scripts/build-rounded-fonts.py. See docs/agent/FONT_SOURCES.md. */"]
    site = website_characters()
    latin = set()

    def add_face(source, name, weight, points, data, css_range=None):
        digest = sha256(data).hexdigest()
        filename = out / f"{name}-{digest[:12]}.woff2"
        filename.write_bytes(data)
        path = filename.relative_to(args.output).as_posix()
        with TTFont(BytesIO(data), lazy=True) as built:
            actual = set(built.getBestCmap())
            assert points <= actual and (source["file"].endswith(".woff2") or points == actual)
            version = built["name"].getDebugName(5)
            family = built["name"].getDebugName(16) or built["name"].getDebugName(1)
            axes = {axis.axisTag: [axis.minValue, axis.maxValue] for axis in built["fvar"].axes} if "fvar" in built else {}
            if isinstance(weight, int):
                assert built["OS/2"].usWeightClass == weight
            else:
                assert axes["wght"][0] <= 400 <= 700 <= axes["wght"][1]
        assets.append({
            "path": path, "locale": locale, "family": css_family, "internalFamily": family,
            "weight": weight, "axes": axes, "version": version, "subset": name, "source": source["file"],
            "bytes": len(data), "sha256": digest, "codepoints": len(points), "ranges": unicode_ranges(points),
        })
        declaration_weight = "400 700" if weight == "400 700" else str(weight)
        css.extend([
            "", "@font-face {", f'  font-family: "{css_family}";',
            f'  src: url("/{path.removeprefix("public/")}") format("woff2");',
            "  font-style: normal;", f"  font-weight: {declaration_weight};",
            "  font-display: swap;", f"  unicode-range: {css_range or unicode_ranges(points)};", "}",
        ])

    with ProcessPoolExecutor(max_workers=args.jobs) as executor:
        builds = []
        for locale, slug, css_family in FACE_GROUPS:
            group = groups[slug]
            out = args.output / ASSET_DIR / slug
            out.mkdir(parents=True)
            license_data = (args.inputs / group["license"]["file"]).read_bytes()
            license_path = out / "OFL.txt"
            license_path.write_bytes(license_data)
            licenses.append({"locale": locale, "path": license_path.relative_to(args.output).as_posix(),
                             "bytes": len(license_data), "sha256": sha256(license_data).hexdigest()})
            if locale in ("en", "ko"):
                for source in group["sources"]:
                    data = (args.inputs / source["file"]).read_bytes()
                    with TTFont(BytesIO(data), lazy=True) as font:
                        points = set(font.getBestCmap())
                    if locale == "en":
                        points &= unroll_ranges(source["unicodeRange"])
                        latin.update(points)
                    else:
                        points -= latin
                    add_face(source, source["subset"], source["weight"], points, data, source.get("unicodeRange"))
                continue

            desktop = desktop_characters(locale)
            for weight in WEIGHTS:
                source = next(source for source in group["sources"] if weight in source["weights"])
                task = executor.submit(build_regional_faces, args.inputs / source["file"], locale, weight, latin, desktop, site)
                builds.append((locale, css_family, out, source, weight, task))

        for locale, css_family, out, source, weight, build in builds:
            for name, points, data in build.result():
                add_face(source, name, weight, points, data)

    css_path = args.output / CSS
    css_path.parent.mkdir(parents=True)
    css_path.write_text("\n".join(css) + "\n", encoding="utf-8", newline="\n")
    manifest = args.output / MANIFEST
    manifest.parent.mkdir(parents=True)
    manifest.write_text(json.dumps({
        "schemaVersion": 2, "assetCount": len(assets), "assets": assets, "licenses": licenses,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
