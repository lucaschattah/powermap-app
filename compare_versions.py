#!/usr/bin/env python3
import os
import json

def read_file(path):
    """Read file safely, return empty string if not found"""
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return f.read()
    except:
        return None

def compare_files(v04_path, v05_path):
    """Compare two files and return status"""
    v04_content = read_file(v04_path)
    v05_content = read_file(v05_path)
    
    if v04_content is None:
        return f"V0.4 file not found: {v04_path}"
    if v05_content is None:
        return f"V0.5 file not found: {v05_path}"
    
    if v04_content == v05_content:
        return "IDENTICAL"
    else:
        return "DIFFERENT"

# Files to compare
files_to_compare = [
    ("V0.4/webapp/control/OrgChart.js", "V0.5/webapp/control/OrgChart.js"),
    ("V0.4/webapp/controller/Map.controller.js", "V0.5/webapp/controller/Map.controller.js"),
    ("V0.4/webapp/controller/Home.controller.js", "V0.5/webapp/controller/Home.controller.js"),
    ("V0.4/webapp/css/style.css", "V0.5/webapp/css/style.css"),
    ("V0.4/webapp/fragment/PersonDialog.fragment.xml", "V0.5/webapp/fragment/PersonDialog.fragment.xml"),
    ("V0.4/webapp/fragment/NewMapDialog.fragment.xml", "V0.5/webapp/fragment/NewMapDialog.fragment.xml"),
    ("V0.4/webapp/view/Home.view.xml", "V0.5/webapp/view/Home.view.xml"),
    ("V0.4/webapp/view/Map.view.xml", "V0.5/webapp/view/Map.view.xml"),
    ("V0.4/webapp/model/models.js", "V0.5/webapp/model/models.js"),
    ("V0.4/webapp/i18n/i18n.properties", "V0.5/webapp/i18n/i18n.properties"),
    ("V0.4/backend/prisma/schema.prisma", "V0.5/backend/prisma/schema.prisma"),
]

print("=== FILE COMPARISON RESULTS ===\n")
for v04, v05 in files_to_compare:
    result = compare_files(v04, v05)
    print(f"{v04}")
    print(f"  > {result}\n")

# Check for new files in V0.5
print("\n=== NEW FILES IN V0.5 ===\n")
dirs_to_check = [
    ("V0.4/webapp/control", "V0.5/webapp/control"),
    ("V0.4/webapp/controller", "V0.5/webapp/controller"),
    ("V0.4/backend/src/routes", "V0.5/backend/src/routes"),
]

for v04_dir, v05_dir in dirs_to_check:
    v04_files = set()
    v05_files = set()
    
    if os.path.isdir(v04_dir):
        v04_files = set(os.listdir(v04_dir))
    if os.path.isdir(v05_dir):
        v05_files = set(os.listdir(v05_dir))
    
    new_files = v05_files - v04_files
    if new_files:
        print(f"{v05_dir}:")
        for f in sorted(new_files):
            print(f"  + {f}")
        print()
    else:
        print(f"{v05_dir}: No new files\n")
