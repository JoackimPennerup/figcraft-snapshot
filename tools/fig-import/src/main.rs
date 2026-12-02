//! Reads a `.fig` file on stdin, imports it with FigCraft's importer, and prints the import's
//! warnings and every layer, depth first, as JSON: each layer as FigCraft serializes it, without
//! its ids, with its depth below the page.

use std::io::Read;

use figcraft_doc::{Document, NodeId};

fn dump(doc: &Document, id: NodeId, depth: usize, out: &mut Vec<serde_json::Value>) {
    let Some(node) = doc.node(id) else { return };
    let mut value = serde_json::to_value(node).expect("a layer serializes");
    if let Some(fields) = value.as_object_mut() {
        for key in ["children", "parent", "id"] {
            fields.remove(key);
        }
        fields.insert("depth".into(), depth.into());
    }
    out.push(value);
    for child in &node.children {
        dump(doc, *child, depth + 1, out);
    }
}

fn main() {
    let mut bytes = Vec::new();
    std::io::stdin().read_to_end(&mut bytes).expect("read the .fig file from stdin");
    let (doc, warnings) = figcraft_format::fig::import(&bytes, "import").expect("FigCraft imports the file");
    let mut layers = Vec::new();
    for page in &doc.pages {
        dump(&doc, *page, 0, &mut layers);
    }
    println!("{}", serde_json::json!({ "warnings": warnings, "layers": layers }));
}
