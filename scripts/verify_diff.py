import zipfile
import xml.etree.ElementTree as ET

namespaces = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}

with zipfile.ZipFile('baocao.docx', 'r') as z1:
    xml1 = z1.read('word/document.xml')
with zipfile.ZipFile('baocao_updated.docx', 'r') as z2:
    xml2 = z2.read('word/document.xml')

root1 = ET.fromstring(xml1)
root2 = ET.fromstring(xml2)

p1 = root1.findall('.//w:p', namespaces)
p2 = root2.findall('.//w:p', namespaces)

print(f"Total paragraphs - Original: {len(p1)}, Updated: {len(p2)}")
assert len(p1) == len(p2), "Paragraph counts must match!"

differences = []
for idx in range(len(p1)):
    t1 = ''.join([elem.text for elem in p1[idx].findall('.//w:t', namespaces) if elem.text]).strip()
    t2 = ''.join([elem.text for elem in p2[idx].findall('.//w:t', namespaces) if elem.text]).strip()
    if t1 != t2:
        differences.append((idx, t1, t2))

print(f"Total paragraphs with differences: {len(differences)}")
for idx, t1, t2 in differences:
    print(f"\n--- Paragraph [{idx}] ---")
    print(f"  OLD: {t1[:90]}...")
    print(f"  NEW: {t2[:90]}...")

