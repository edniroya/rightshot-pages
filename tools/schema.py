"""Writes the structured data (JSON-LD) in index.html and support.html.

The FAQ answers in the structured data must match the FAQs people see, so
they are read from the pages themselves. Run this after changing an FAQ,
a price or the app version:

    python3 tools/schema.py          # rewrite the blocks
    python3 tools/schema.py --check  # fail if a block is out of date
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://rightshot.edniroya.com/"
START, END = "<!-- schema:start -->", "<!-- schema:end -->"

# Facts that are not read from the page. Keep them in step with the site.
MAC_VERSION = "1.2"
PRO_PRICES = [("22.99", "GBP"), ("25.99", "EUR"), ("27.99", "USD")]
EXTENSION_URL = "https://chromewebstore.google.com/detail/rightshot/adfhiflmcijabcmelnndfnlocofpcgao"


def text(fragment):
    """Text of an HTML fragment on one line, keeping links (made absolute) so answers stand alone."""
    fragment = re.sub(r"<(br|/?p)\b[^>]*>", " ", fragment)
    fragment = re.sub(r'href="(?!https?:|mailto:)#?([^"]*)"', lambda m: f'href="{SITE}{m.group(1)}"', fragment)
    fragment = re.sub(r"<(?!/?a\b)[^>]+>", "", fragment)
    return " ".join(html.unescape(fragment).split())


def faqs(page):
    """(question, answer) pairs from the page's <details> FAQs, in order."""
    found = re.findall(r"<details[^>]*>\s*<summary>(.*?)</summary>\s*<p>(.*?)</p>\s*</details>", page, re.S)
    if not found:
        sys.exit("no FAQs found")
    return [(text(q), text(a)) for q, a in found]


def faq_page(page, url):
    return {
        "@type": "FAQPage",
        "@id": url + "#faq",
        "url": url,
        "isPartOf": {"@id": SITE + "#website"},
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
            for q, a in faqs(page)
        ],
    }


def home_graph(page):
    org = {
        "@type": "Organization",
        "@id": SITE + "#org",
        "name": "Edniroya Ltd",
        "url": SITE,
        "email": "hello@edniroya.com",
        "logo": SITE + "assets/icon-512.png",
    }
    website = {
        "@type": "WebSite",
        "@id": SITE + "#website",
        "url": SITE,
        "name": "RightShot",
        "inLanguage": "en-GB",
        "publisher": {"@id": SITE + "#org"},
    }
    mac = {
        "@type": "SoftwareApplication",
        "@id": SITE + "#app",
        "name": "RightShot",
        "alternateName": "RightShot for Mac",
        "description": (
            "A screenshot and screen recording app for Mac. Hold the right mouse button and drag "
            "to capture, then mark it up and paste. Free, with an optional one-time RightShot Pro "
            "purchase and a 14-day free trial."
        ),
        "url": SITE,
        "downloadUrl": "https://rightshot-licence.ednrs.workers.dev/download",
        "applicationCategory": "UtilitiesApplication",
        "applicationSubCategory": "Screenshot and screen recording",
        "operatingSystem": "macOS 26 or later",
        "processorRequirements": "Apple silicon or Intel",
        "softwareVersion": MAC_VERSION,
        "releaseNotes": SITE + "changelog.html",
        "image": SITE + "assets/og-image.png",
        "screenshot": [SITE + "assets/" + n for n in (
            "home/capture-marked.webp", "home/shelf.webp", "home/studio-zooms.webp", "home/studio-camera.webp",
            "home/studio-markup.webp", "home/studio-look.webp", "home/guide.webp")],
        "video": {"@id": SITE + "#film"},
        "featureList": [
            "Right-drag to capture an area",
            "Hold the right button for a capture menu",
            "Markup: boxes, circles, arrows, numbered steps, text, highlighter, magnifier, blur and redact",
            "Screen and browser tab recording with system audio and microphone",
            "Copy Text from anything on screen",
            "A shelf of the last 30 captures and recordings",
            "Pro: Recording Studio, with zooms on clicks, smooth cursor movement, cut still moments and markup on video",
            "Pro: Clean Voice, which takes out background noise",
            "Pro: captions written on your Mac, kept in the video and as an .srt file",
            "Pro: camera bubble",
            "Pro: Scrolling Capture",
            "Pro: Save as GIF",
            "Pro: Create Guide, for step-by-step guides",
            "Pro: Studio backgrounds and watermarks",
            "Pro: Auto Redact in screenshots and recordings",
            "Pro: search the text inside your captures",
        ],
        "offers": [
            {"@type": "Offer", "name": "RightShot", "price": "0", "priceCurrency": "GBP", "url": SITE + "#download"},
        ] + [
            {"@type": "Offer", "name": "RightShot Pro", "price": p, "priceCurrency": c, "url": SITE + "#pricing"}
            for p, c in PRO_PRICES
        ],
        "publisher": {"@id": SITE + "#org"},
    }
    film = {
        "@type": "VideoObject",
        "@id": SITE + "#film",
        "name": "The Right Button: the RightShot film",
        "description": (
            "How RightShot works on a Mac: click the right button for your Mac's menu, hold it for "
            "RightShot's menu, or drag for a screenshot. Then the shelf, recording and Auto Redact."
        ),
        "thumbnailUrl": SITE + "assets/film-poster.jpg",
        "contentUrl": SITE + "assets/rightshot-film.mp4",
        "uploadDate": "2026-12-01T10:53:12+09:00",
        "duration": "PT1M10S",
        "publisher": {"@id": SITE + "#org"},
    }
    extension = {
        "@type": "SoftwareApplication",
        "@id": SITE + "#extension",
        "name": "RightShot browser extension",
        "description": (
            "Captures a full web page, a section, an area or the visible page in Chrome, Brave or Edge, "
            "and lets you mark it up. Works on its own or with RightShot for Mac."
        ),
        "url": EXTENSION_URL,
        "applicationCategory": "BrowserApplication",
        "operatingSystem": "Chrome, Brave or Edge on any computer",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "GBP"},
        "publisher": {"@id": SITE + "#org"},
    }
    return [org, website, mac, film, extension, faq_page(page, SITE)]


PAGES = {
    "index.html": home_graph,
    "support.html": lambda page: [faq_page(page, SITE + "support.html")],
}


def block(graph):
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f'{START}\n<script type="application/ld+json">\n{data}\n</script>\n{END}'


def main():
    check = "--check" in sys.argv
    stale = []
    for name, build in PAGES.items():
        path = ROOT / name
        page = path.read_text(encoding="utf-8")
        if page.count(START) != 1 or page.count(END) != 1:
            sys.exit(f"{name}: needs exactly one {START} ... {END}")
        before, rest = page.split(START)
        _, after = rest.split(END)
        new = before + block(build(page)) + after
        if new != page:
            stale.append(name)
            if not check:
                path.write_text(new, encoding="utf-8")
    if check and stale:
        sys.exit("structured data out of date in " + ", ".join(stale) + ": run python3 tools/schema.py")
    print("updated " + ", ".join(stale) if stale and not check else "structured data up to date")


if __name__ == "__main__":
    main()
