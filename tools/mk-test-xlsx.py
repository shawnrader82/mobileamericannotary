import zipfile

rows = [
  ["Property Address","County","APN / Parcel ID","Owner Names","Document Numbers","Recording Years","Expected Documents"],
  ["789 Pine Blvd, Long Beach, CA 90802","Los Angeles","6432-011-020","Ortega, Luis","DG-987654321; Bk 9001 Pg 12","2001-2010","7"],
  ["321 Palm Dr, Oxnard, CA 93030","Ventura","","Whitfield, Karen","","2015","4"],
  ["55 Harbor Way, Newport Beach, CA 92661","Orange","234-567-89","Chen, Wei","4821357","2019","2"],
  ["9 Elm St, Pasadena, CA 91101","LA","5731-220-000","Delgado, Rosa","","1985-1995","6"],
  ["12 Extra Rd, Burbank, CA 91502","Los Angeles","","Kwan, Alice","","2020","3"],
  ["77 Overflow Ln, Anaheim, CA 92801","Orange","","Park, Sam","","2018","2"],
  ["88 Over Rd, Torrance, CA 90501","Los Angeles","","Ito, Ken","","2011","1"],
]

def col(i):
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s

def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

sheet = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>']
sheet.append('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>')
for r, row in enumerate(rows, 1):
    cells = []
    for c, v in enumerate(row):
        ref = f"{col(c)}{r}"
        if v == "":
            continue
        cells.append(f'<c r="{ref}" t="inlineStr"><is><t>{esc(v)}</t></is></c>')
    sheet.append(f'<row r="{r}">{"".join(cells)}</row>')
sheet.append("</sheetData></worksheet>")

with zipfile.ZipFile("/tmp/test-orders.xlsx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      '<Default Extension="xml" ContentType="application/xml"/>'
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      "</Types>")
    z.writestr("_rels/.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      "</Relationships>")
    z.writestr("xl/workbook.xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      '<sheets><sheet name="Orders" sheetId="1" r:id="rId1"/></sheets></workbook>')
    z.writestr("xl/_rels/workbook.xml.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      "</Relationships>")
    z.writestr("xl/worksheets/sheet1.xml", "".join(sheet))
print("wrote /tmp/test-orders.xlsx")
