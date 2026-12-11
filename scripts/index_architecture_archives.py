"""Index public project-page metadata. Use --cache DIR to reuse HTML between runs."""
import argparse
import html
import json
import re
import tempfile
import time
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from urllib.request import urlopen
from xml.etree import ElementTree


INDEXES = {
    'piano': 'https://www.fondazionerenzopiano.org/en/project/?mode=box',
    'aalto': 'https://www.alvaraalto.fi/en/works/architecture/',
    'corbusier': 'https://www.fondationlecorbusier.fr/work_architecture-sitemap.xml',
}
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / 'docs/research/architectural-references/catalogue.jsonl'


def fetch_page(url, cache_file):
    if cache_file.is_file():
        return cache_file.read_text(encoding='utf8')
    with urlopen(url, timeout=45) as response:
        page = response.read().decode('utf8')
    cache_file.write_text(page, encoding='utf8')
    time.sleep(0.2)
    return page


def project_urls(source, index):
    if source == 'corbusier':
        return [loc.text for loc in ElementTree.fromstring(index).findall('{*}url/{*}loc')
                if '/en/work-architecture/' in loc.text and '/projects-' not in loc.text]
    path = '/en/project/' if source == 'piano' else '/en/architecture/'
    urls = (urljoin(INDEXES[source], s) for s in re.findall(r'href="([^"]+)"', index))
    return list(dict.fromkeys(url for url in urls if urlsplit(url).hostname == urlsplit(INDEXES[source]).hostname
                              and re.fullmatch(path + r'[^/]+/', urlsplit(url).path) and not urlsplit(url).query))


def clean(value):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', value)).split())


def field(pattern, page):
    found = re.search(pattern, page, re.I | re.S)
    return clean(found[1]) if found else ''


def drawing_role(label):
    for name, pattern in (
        ('sketch', r'sketch(?:es)?|croquis|esquisse|schizzo'),
        ('model-study', r'study model|model of|model study|maquette|scale model'),
        ('construction', r'under construction|construction site|during construction|chantier|scaffolding'),
        ('section', r'section|cross.section|coupe|sections'),
        ('elevation', r'elevation|élévation'),
        ('plan', r'plan|plans|floorplan|groundplan'),
    ):
        if re.search(r'\b(?:' + pattern + r')\b', label, re.I):
            return name
    return None


def piano_items(page):
    for kind, num, block in re.findall(r'<section[^>]+id="section-(images|drawings|models)-(\d+)"[^>]*>(.*?)</section>', page, re.S):
        fields = {clean(k): clean(v) for k, v in re.findall(
            r'<div class="dt"><p>(.*?)</p></div>\s*<div class="dd"><p>(.*?)</p></div>', block, re.S)}
        role = drawing_role(fields.get('Subject') or fields.get('Title', ''))
        item = {'id': f'section-{kind}-{num}',
                'type': 'model-study' if kind == 'models' else role or ('drawing' if kind == 'drawings' else 'image')}
        date = fields.get('Date')
        if date and date != '-':
            item['date'] = date
        yield field(r'data-src="([^"]+)"', block), item


def aalto_items(page):
    for src, number, raw in re.findall(
        r'<div class="slide(?: first-slide)?">\s*<img src="([^"]+)"[^>]*>\s*<div class="slide-desc">\s*'
        r'<span class="slide-number">&mdash; (\d+)</span>\s*<div class="slide-text">\s*<p>(.*?)</p>', page, re.S
    ):
        caption = clean(raw)
        label = re.split(r'\b(?:Photo(?:graph)?|Drawing)\s*(?=[:©])', caption, flags=re.I)[0]
        role = drawing_role(label)
        if not role:
            if re.search(r'\bdrawing\s*[:©]', caption, re.I):
                role = 'drawing'
            elif re.search(r'\bphoto(?:graph)?\s*[:©]', caption, re.I):
                role = 'photo'
        yield src, {'id': number, 'type': role or 'image'}


def corbusier_items(page):
    for block in re.findall(r'<li class="swiper-slide">(.*?)</li>', page, re.S):
        src = field(r'<img[^>]*src="([^"]+)"', block)
        caption = field(r'<div class="subtitle">(.*?)</div>', block)
        label = re.split(r'©|\bPhoto(?:graphie)?\s*:', caption, flags=re.I)[0]
        role = drawing_role(label) or ('photo' if re.search(r'\bphoto(?:graphie)?\s*:', caption, re.I) else 'image')
        # The gallery presents the same asset again as a resized thumbnail.
        yield re.sub(r'-\d+x\d+(?=\.\w+$)', '', src), {'id': unquote(urlsplit(src).path.rsplit('/', 1)[-1]), 'type': role}


def index_archives(cache, output):
    cache.mkdir(parents=True, exist_ok=True)
    projects = []
    for source, index in INDEXES.items():
        urls = project_urls(source, fetch_page(index, cache / f'index-{source}'))
        if not urls:
            raise ValueError(f'No project links in {source} index')
        for url in urls:
            slug = urlsplit(url).path.strip('/').split('/')[-1]
            page = fetch_page(url, cache / f'{source}-{slug}.html')
            title = field(r'<title>(.*?)</title>', page)
            if source == 'piano':
                title = field(r'<h1 class="project-title[^"]*">(.*?)</h1>', page)
                items = piano_items(page)
            elif source == 'aalto':
                title = title.split(' - Alvar Aalto Foundation')[0]
                items = aalto_items(page)
            else:
                title = field(r"""<h1[^>]*class=['"]part-1['"][^>]*>(.*?)</h1>""", page) or title.split(' - Fondation')[0]
                items = corbusier_items(page)
            records = {}
            for key, item in items:
                if key:
                    records.setdefault(key, item)
            projects.append(dict(collection=source, title=title, url=url, records=list(records.values())))
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf8', newline='\n', dir=output.parent, delete=False) as f:
        for project in projects:
            f.write(json.dumps(project, ensure_ascii=False, separators=(',', ':')) + '\n')
    Path(f.name).replace(output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        index_archives(args.cache or Path(temp), args.output)
