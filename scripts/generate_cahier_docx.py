from datetime import datetime, timezone
from pathlib import Path
import re
import argparse
import zipfile
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = ROOT / "docs" / "cahier-des-charges-seneora.md"
DEFAULT_OUTPUT = ROOT / "docs" / "Cahier_des_charges_SENEORA.docx"

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
ET.register_namespace("w", W)
ET.register_namespace("r", R)


def q(name):
    return f"{{{W}}}{name}"


def element(parent, name, attrs=None):
    node = ET.SubElement(parent, q(name))
    if attrs:
        for key, value in attrs.items():
            node.set(q(key), str(value))
    return node


def add_text_run(paragraph, text, *, bold=False, italic=False, color=None, size=None, font="Aptos"):
    run = element(paragraph, "r")
    props = element(run, "rPr")
    element(props, "rFonts", {"ascii": font, "hAnsi": font, "cs": font})
    if bold:
        element(props, "b")
    if italic:
        element(props, "i")
    if color:
        element(props, "color", {"val": color})
    if size:
        element(props, "sz", {"val": size})
        element(props, "szCs", {"val": size})
    node = element(run, "t")
    if text[:1].isspace() or text[-1:].isspace():
        node.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    node.text = text
    return run


def add_inline(paragraph, text, base_color=None):
    pattern = re.compile(r"(\*\*.+?\*\*|\*.+?\*|`.+?`|\[.+?\]\(https?://[^)]+\))")
    cursor = 0
    for match in pattern.finditer(text):
        if match.start() > cursor:
            add_text_run(paragraph, text[cursor:match.start()], color=base_color)
        token = match.group(0)
        if token.startswith("**"):
            add_text_run(paragraph, token[2:-2], bold=True, color=base_color)
        elif token.startswith("`"):
            add_text_run(paragraph, token[1:-1], font="Consolas", color="71404D")
        elif token.startswith("["):
            link = re.fullmatch(r"\[(.+?)\]\((https?://[^)]+)\)", token)
            if link:
                add_text_run(paragraph, f"{link.group(1)} ({link.group(2)})", color=base_color)
        else:
            add_text_run(paragraph, token[1:-1], italic=True, color=base_color)
        cursor = match.end()
    if cursor < len(text):
        add_text_run(paragraph, text[cursor:], color=base_color)


def paragraph(body, text="", style=None, *, before=0, after=6, left=None, hanging=None):
    p = element(body, "p")
    ppr = element(p, "pPr")
    if style:
        element(ppr, "pStyle", {"val": style})
    spacing = {"before": before, "after": after, "line": 270, "lineRule": "auto"}
    element(ppr, "spacing", spacing)
    if left is not None:
        ind = {"left": left}
        if hanging is not None:
            ind["hanging"] = hanging
        element(ppr, "ind", ind)
    if text:
        add_inline(p, text)
    return p


def page_break(body):
    p = element(body, "p")
    run = element(p, "r")
    element(run, "br", {"type": "page"})


def set_cell_shading(cell, fill):
    tcpr = cell.find(q("tcPr"))
    if tcpr is None:
        tcpr = element(cell, "tcPr")
    element(tcpr, "shd", {"fill": fill, "val": "clear"})


def set_cell_margins(cell):
    tcpr = cell.find(q("tcPr"))
    if tcpr is None:
        tcpr = element(cell, "tcPr")
    margins = element(tcpr, "tcMar")
    for side in ("top", "start", "bottom", "end"):
        element(margins, side, {"w": 100 if side in ("start", "end") else 70, "type": "dxa"})


def add_table(body, rows):
    table = element(body, "tbl")
    props = element(table, "tblPr")
    element(props, "tblW", {"w": 5000, "type": "pct"})
    element(props, "tblLayout", {"type": "autofit"})
    borders = element(props, "tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element(borders, side, {"val": "single", "sz": 4, "space": 0, "color": "E5DDD5"})
    for row_index, row_data in enumerate(rows):
        row = element(table, "tr")
        if row_index == 0:
            element(element(row, "trPr"), "tblHeader")
        for value in row_data:
            cell = element(row, "tc")
            set_cell_margins(cell)
            if row_index == 0:
                set_cell_shading(cell, "4B172B")
            elif row_index % 2 == 0:
                set_cell_shading(cell, "F7F3EF")
            p = element(cell, "p")
            ppr = element(p, "pPr")
            element(ppr, "spacing", {"before": 0, "after": 0, "line": 230, "lineRule": "auto"})
            add_inline(p, value)
            for run in p.findall(q("r")):
                rpr = run.find(q("rPr"))
                if rpr is None:
                    rpr = element(run, "rPr")
                if row_index == 0:
                    element(rpr, "b")
                    element(rpr, "color", {"val": "FFFFFF"})
                element(rpr, "sz", {"val": 18})
                element(rpr, "szCs", {"val": 18})
    paragraph(body, "", after=3)


def styles_xml():
    styles = ET.Element(q("styles"))
    normal = element(styles, "style", {"type": "paragraph", "default": "1", "styleId": "Normal"})
    element(normal, "name", {"val": "Normal"})
    rpr = element(normal, "rPr")
    element(rpr, "rFonts", {"ascii": "Aptos", "hAnsi": "Aptos"})
    element(rpr, "sz", {"val": 21})
    element(rpr, "color", {"val": "29241F"})

    defs = [
        ("Title", "Title", 42, "4B172B", True),
        ("Subtitle", "Subtitle", 25, "8B555D", False),
        ("Heading1", "heading 1", 31, "4B172B", True),
        ("Heading2", "heading 2", 25, "71404D", True),
        ("Heading3", "heading 3", 22, "4B172B", True),
        ("Quote", "Quote", 19, "827C75", False),
    ]
    for style_id, name, size, color, bold in defs:
        style = element(styles, "style", {"type": "paragraph", "styleId": style_id})
        element(style, "name", {"val": name})
        ppr = element(style, "pPr")
        element(ppr, "keepNext")
        element(ppr, "spacing", {"before": 250 if style_id.startswith("Heading") else 0,
                                  "after": 100 if style_id.startswith("Heading") else 160,
                                  "line": 270, "lineRule": "auto"})
        rpr = element(style, "rPr")
        element(rpr, "rFonts", {"ascii": "Aptos Display", "hAnsi": "Aptos Display"})
        element(rpr, "sz", {"val": size})
        element(rpr, "color", {"val": color})
        if bold:
            element(rpr, "b")
    return ET.tostring(styles, encoding="utf-8", xml_declaration=True)


def header_xml():
    root = ET.Element(q("hdr"))
    p = element(root, "p")
    ppr = element(p, "pPr")
    element(ppr, "jc", {"val": "right"})
    add_text_run(p, "SENEORA  |  DOCUMENT DE RÉFÉRENCE", bold=True, color="8B555D", size=16)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def footer_xml():
    root = ET.Element(q("ftr"))
    p = element(root, "p")
    ppr = element(p, "pPr")
    element(ppr, "jc", {"val": "center"})
    add_text_run(p, "SENEORA Parfumerie  ·  ", color="827C75", size=16)
    add_text_run(p, "Page ", color="827C75", size=16)
    run = element(p, "r")
    element(element(run, "rPr"), "color", {"val": "827C75"})
    field = element(run, "fldChar", {"fldCharType": "begin"})
    instr_run = element(p, "r")
    instr = element(instr_run, "instrText")
    instr.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    instr.text = " PAGE "
    end_run = element(p, "r")
    element(end_run, "fldChar", {"fldCharType": "end"})
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def parse_markdown(lines):
    body = ET.Element(q("body"))
    title = lines[0].removeprefix("# ").strip()
    subtitle = lines[2].removeprefix("## ").strip()
    p = paragraph(body, "SENEORA PARFUMERIE", before=1500, after=240)
    for run in p.findall(q("r")):
        rpr = run.find(q("rPr"))
        if rpr is None:
            rpr = element(run, "rPr")
        element(rpr, "b")
        element(rpr, "color", {"val": "8B555D"})
        element(rpr, "sz", {"val": 22})
        element(rpr, "szCs", {"val": 22})
    paragraph(body, title, "Title", after=180)
    paragraph(body, subtitle, "Subtitle", after=430)
    for line in lines[4:8]:
        cleaned = line.strip()
        if cleaned:
            paragraph(body, cleaned.replace("**", ""), after=70)
    quote_line = next((line.strip()[2:].strip() for line in lines[8:12] if line.strip().startswith(">")), "")
    if quote_line:
        paragraph(body, quote_line, "Quote", before=300, after=200)
    page_break(body)

    start = next((i for i, line in enumerate(lines) if line.strip() == "## Sommaire"), len(lines))
    index = start
    while index < len(lines):
        line = lines[index].rstrip()
        if not line.strip() or line.strip() == "---":
            index += 1
            continue
        if line.startswith("## "):
            paragraph(body, line[3:].strip(), "Heading1", before=380, after=150)
            index += 1
            continue
        if line.startswith("### "):
            paragraph(body, line[4:].strip(), "Heading2", before=250, after=100)
            index += 1
            continue
        if line.startswith("#### "):
            paragraph(body, line[5:].strip(), "Heading3", before=180, after=70)
            index += 1
            continue
        if line.startswith("|"):
            table_lines = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                cells = [cell.strip() for cell in lines[index].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", cell) for cell in cells):
                    table_lines.append(cells)
                index += 1
            add_table(body, table_lines)
            continue
        if line.startswith("- ") or re.match(r"\d+\. ", line):
            if line.startswith("- "):
                text = "•  " + line[2:].strip()
            else:
                text = line.strip()
            paragraph(body, text, before=0, after=50, left=260, hanging=180)
            index += 1
            continue
        if line.startswith(">"):
            paragraph(body, line[1:].strip(), "Quote", after=120)
            index += 1
            continue
        paragraph(body, line.strip(), after=105)
        index += 1

    sect = element(body, "sectPr")
    element(sect, "headerReference", {"type": "default", "id": "rId2"})
    element(sect, "footerReference", {"type": "default", "id": "rId3"})
    element(sect, "pgSz", {"w": 11906, "h": 16838})
    element(sect, "pgMar", {"top": 1200, "right": 1200, "bottom": 1200, "left": 1200,
                             "header": 600, "footer": 600, "gutter": 0})
    return body


def main():
    parser = argparse.ArgumentParser(description="Convertit un document Markdown SENEORA en fichier Word.")
    parser.add_argument("source", nargs="?", type=Path, default=DEFAULT_SOURCE, help="Fichier Markdown source")
    parser.add_argument("output", nargs="?", type=Path, default=DEFAULT_OUTPUT, help="Fichier DOCX à créer")
    args = parser.parse_args()
    lines = args.source.read_text(encoding="utf-8").splitlines()
    title = lines[0].removeprefix("# ").strip()
    document = ET.Element(q("document"))
    body = parse_markdown(lines)
    document.append(body)
    doc_xml = ET.tostring(document, encoding="utf-8", xml_declaration=True)

    content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="xml" ContentType="application/xml"/>
 <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
 <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
 <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
 <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
 <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
 <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>'''
    root_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>'''
    doc_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
 <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
 <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>'''
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    core = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
 <dc:title>{title}</dc:title><dc:subject>Document de référence SENEORA</dc:subject><dc:creator>SENEORA Parfumerie</dc:creator>
 <dcterms:created xsi:type="dcterms:W3CDTF">{now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">{now}</dcterms:modified>
</cp:coreProperties>'''
    app = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Word</Application></Properties>'''

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", root_rels)
        archive.writestr("word/document.xml", doc_xml)
        archive.writestr("word/styles.xml", styles_xml())
        archive.writestr("word/header1.xml", header_xml())
        archive.writestr("word/footer1.xml", footer_xml())
        archive.writestr("word/_rels/document.xml.rels", doc_rels)
        archive.writestr("docProps/core.xml", core)
        archive.writestr("docProps/app.xml", app)
    print(args.output)


if __name__ == "__main__":
    main()
